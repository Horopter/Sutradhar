/**
 * Social Agent - Optimus Layer
 * Manages study groups, forums, and peer interactions
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { ErrorCode } from '../utils/error-codes';

export interface StudyGroup {
  name: string;
  courseSlug: string;
  description: string;
  createdBy: string;
  memberIds: string[];
  isPublic: boolean;
}

export interface ForumPost {
  userId: string;
  lessonId: string;
  courseSlug: string;
  title: string;
  content: string;
  tags: string[];
}

export interface ForumReply {
  postId: string;
  userId: string;
  content: string;
}

export class SocialAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('SocialAgent', 'Manages study groups, forums, and peer interactions', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Create a study group
   */
  async createStudyGroup(
    name: string,
    courseSlug: string,
    description: string,
    createdBy: string,
    isPublic: boolean = true,
    context?: AgentContext
  ): Promise<AgentResult<StudyGroup>> {
    try {
      const group: StudyGroup = {
        name,
        courseSlug,
        description,
        createdBy,
        memberIds: [createdBy],
        isPublic
      };

      // Try Convex first, fallback to MongoDB
      let groupId: string;
      try {
        const convexGroupId = await this.convexMutation('studyGroups:create', {
          ...group,
          createdAt: Date.now()
        }, context);
        groupId = convexGroupId as string;
        
        // Backup to MongoDB if available
        if (this.repositories?.studyGroups) {
          try {
            const mongoGroupId = await this.repositories.studyGroups.createGroup({
              name,
              courseSlug,
              description,
              createdBy,
              memberIds: [createdBy],
              isPublic,
            });
            groupId = mongoGroupId;
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for study group creation', { error: getErrorMessage(mongoError), name });
          }
        }
      } catch (convexError: unknown) {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.studyGroups) {
          try {
            groupId = await this.repositories.studyGroups.createGroup({
              name,
              courseSlug,
              description,
              createdBy,
              memberIds: [createdBy],
              isPublic,
            });
            log.info('Study group created in MongoDB backup', { groupId, name });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), name });
            throw convexError; // Re-throw original error
          }
        } else {
          throw convexError; // Re-throw if no MongoDB backup available
        }
      }

      // Add creator as admin member - Try Convex first, backup to MongoDB
      try {
        await this.convexMutation('studyGroupMembers:create', {
          groupId,
          userId: createdBy,
          role: 'admin',
          joinedAt: Date.now()
        }, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.studyGroupMembers) {
          try {
            await this.repositories.studyGroupMembers.addMember(groupId, createdBy, 'admin');
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for study group member', { error: getErrorMessage(mongoError), groupId, userId: createdBy });
          }
        }
      } catch (convexError: unknown) {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.studyGroupMembers) {
          try {
            await this.repositories.studyGroupMembers.addMember(groupId, createdBy, 'admin');
            log.info('Study group member added in MongoDB backup', { groupId, userId: createdBy });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), groupId });
          }
        }
      }

      return this.success({ ...group, id: groupId });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to create study group');
      log.error('Failed to create study group', { error: errorMessage, name, courseSlug, createdBy, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Join a study group
   */
  async joinStudyGroup(
    groupId: string,
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<{ joined: boolean }>> {
    try {
      const group = await this.convexQuery('studyGroups:get', { groupId }, context);
      
      if (!group) {
        return this.error('Study group not found', ErrorCode.CONTENT_NOT_FOUND, context);
      }

      // Check if already a member
      const existing = await this.convexQuery('studyGroupMembers:get', { groupId, userId }, context);
      if (existing) {
        return this.success({ joined: true });
      }

      // Add member
      await this.convexMutation('studyGroupMembers:create', {
        groupId,
        userId,
        role: 'member',
        joinedAt: Date.now()
      }, context);

      // Update group member list
      await this.convexMutation('studyGroups:addMember', {
        groupId,
        userId
      }, context);

      return this.success({ joined: true });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to join study group');
      log.error('Failed to join study group', { error: errorMessage, groupId, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get study groups for a course
   */
  async getStudyGroups(
    courseSlug: string,
    limit: number = 20,
    context?: AgentContext
  ): Promise<AgentResult<StudyGroup[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let groups: StudyGroup[] = [];
      
      const convexGroups = await this.convexQuery('studyGroups:getByCourse', {
        courseSlug,
        limit
      }, context) as StudyGroup[] | null;
      
      if (convexGroups) {
        groups = convexGroups;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.studyGroups && groups.length > 0) {
          try {
            for (const group of groups) {
              const existing = await this.repositories.studyGroups.findByGroupId((group as any).id || (group as any)._id || '');
              if (!existing) {
                await this.repositories.studyGroups.createGroup({
                  name: group.name,
                  courseSlug: group.courseSlug,
                  description: group.description,
                  createdBy: group.createdBy,
                  memberIds: group.memberIds,
                  isPublic: group.isPublic,
                });
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed for study groups', { error: getErrorMessage(mongoError), courseSlug });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.studyGroups) {
          try {
            const mongoGroups = await this.repositories.studyGroups.findByCourse(courseSlug, limit);
            groups = mongoGroups.map(g => ({
              id: g.id || g._id?.toString(),
              name: g.name,
              courseSlug: g.courseSlug,
              description: g.description,
              createdBy: g.createdBy,
              memberIds: g.memberIds,
              isPublic: g.isPublic,
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), courseSlug });
          }
        }
      }

      return this.success(groups);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get study groups');
      log.error('Failed to get study groups', { error: errorMessage, courseSlug, limit, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Create a forum post
   */
  async createPost(
    userId: string,
    lessonId: string,
    courseSlug: string,
    title: string,
    content: string,
    tags: string[] = [],
    context?: AgentContext
  ): Promise<AgentResult<{ postId: string }>> {
    try {
      const post: ForumPost = {
        userId,
        lessonId,
        courseSlug,
        title,
        content,
        tags
      };

      // Try Convex first, fallback to MongoDB
      const postId = await this.convexMutation('forumPosts:create', {
        ...post,
        upvotes: 0,
        answerCount: 0,
        isAnswered: false,
        createdAt: Date.now(),
        updatedAt: Date.now()
      }, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.forumPosts && postId) {
        try {
          await this.repositories.forumPosts.createPost({
            userId,
            lessonId,
            courseSlug,
            title,
            content,
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for forum post creation', { error: getErrorMessage(mongoError), postId, userId });
        }
      }

      const finalPostId = typeof postId === 'string' ? postId : '';
      return this.success({ postId: finalPostId });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to create post');
      log.error('Failed to create post', { error: errorMessage, userId, lessonId, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get forum posts for a lesson
   */
  async getPosts(
    lessonId: string,
    limit: number = 20,
    context?: AgentContext
  ): Promise<AgentResult<any[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let posts: any[] = [];
      
      const convexPosts = await this.convexQuery('forumPosts:getByLesson', {
        lessonId,
        limit
      }, context) as any[] | null;
      
      if (convexPosts) {
        posts = convexPosts;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.forumPosts && posts.length > 0) {
          try {
            // Verify posts exist in MongoDB
            for (const post of posts) {
              const existing = await this.repositories.forumPosts.findByLesson(lessonId);
              const postObj = post as any;
              if (!existing || !existing.find(p => (p._id || '') === (postObj.postId || postObj.id || ''))) {
                // Post missing in MongoDB, create backup
                await this.repositories.forumPosts.createPost({
                  userId: postObj.userId || '',
                  lessonId: postObj.lessonId,
                  courseSlug: postObj.courseSlug,
                  title: postObj.title || '',
                  content: postObj.content || '',
                });
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed', { error: getErrorMessage(mongoError), lessonId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.forumPosts) {
          try {
            const mongoPosts = await this.repositories.forumPosts.findByLesson(lessonId);
            posts = mongoPosts.map(p => ({
              id: p._id || '',
              postId: p._id || '',
              userId: p.userId,
              lessonId: p.lessonId,
              courseSlug: p.courseSlug,
              title: p.title,
              content: p.content,
              tags: [],
              upvotes: p.likes || 0,
              answerCount: p.replies || 0,
              isAnswered: false,
              createdAt: p.createdAt,
              updatedAt: p.updatedAt,
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), lessonId });
          }
        }
      }

      return this.success(posts);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get posts');
      log.error('Failed to get posts', { error: errorMessage, lessonId, limit, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Reply to a forum post
   */
  async replyToPost(
    postId: string,
    userId: string,
    content: string,
    context?: AgentContext
  ): Promise<AgentResult<{ replyId: string }>> {
    try {
      const reply: ForumReply = {
        postId,
        userId,
        content
      };

      // Try Convex first, fallback to MongoDB
      let replyId: string;
      try {
        const convexReplyId = await this.convexMutation('forumReplies:create', {
          ...reply,
          upvotes: 0,
          isAccepted: false,
          createdAt: Date.now(),
          updatedAt: Date.now()
        }, context);
        replyId = convexReplyId as string;
        
        // Backup to MongoDB if available
        if (this.repositories?.forumReplies) {
          try {
            const mongoReplyId = await this.repositories.forumReplies.createReply(postId, userId, content);
            replyId = mongoReplyId;
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for forum reply', { error: getErrorMessage(mongoError), postId });
          }
        }
      } catch (convexError: unknown) {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.forumReplies) {
          try {
            replyId = await this.repositories.forumReplies.createReply(postId, userId, content);
            log.info('Forum reply created in MongoDB backup', { replyId, postId });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), postId });
            throw convexError; // Re-throw original error
          }
        } else {
          throw convexError; // Re-throw if no MongoDB backup available
        }
      }

      // Update post answer count
      await this.convexMutation('forumPosts:incrementAnswerCount', ({ postId } as unknown as Record<string, unknown>), context);

      return this.success({ replyId });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to reply to post');
      log.error('Failed to reply to post', { error: errorMessage, postId, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get replies for a post
   */
  async getReplies(
    postId: string,
    limit: number = 50,
    context?: AgentContext
  ): Promise<AgentResult<any[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let replies: any[] = [];
      
      const convexReplies = await this.convexQuery('forumReplies:getByPost', {
        postId,
        limit
      }, context) as any[] | null;
      
      if (convexReplies) {
        replies = convexReplies;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.forumReplies && replies.length > 0) {
          try {
            for (const reply of replies) {
              const existing = await this.repositories.forumReplies.findByReplyId(reply.replyId || reply.id || '');
              if (!existing) {
                await this.repositories.forumReplies.createReply(
                  postId,
                  reply.userId,
                  reply.content
                );
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed for forum replies', { error: getErrorMessage(mongoError), postId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.forumReplies) {
          try {
            const mongoReplies = await this.repositories.forumReplies.findByPost(postId, limit);
            replies = mongoReplies.map(r => ({
              replyId: r.replyId || r._id?.toString(),
              postId: r.postId,
              userId: r.userId,
              content: r.content,
              upvotes: r.upvotes,
              isAccepted: r.isAccepted,
              createdAt: r.createdAt,
              updatedAt: r.updatedAt,
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), postId });
          }
        }
      }

      return this.success(replies);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get replies');
      log.error('Failed to get replies', { error: errorMessage, postId, limit, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Upvote a post or reply
   */
  async upvote(
    itemType: 'post' | 'reply',
    itemId: string,
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<{ upvotes: number }>> {
    try {
      if (itemType === 'post') {
        await this.convexMutation('forumPosts:upvote', ({ postId: itemId } as unknown as Record<string, unknown>), context);
        const post = await this.convexQuery('forumPosts:get', { postId: itemId }, context);
        const postObj = post && typeof post === 'object' && post !== null ? post as Record<string, unknown> : {};
        return this.success({ upvotes: typeof postObj.upvotes === 'number' ? postObj.upvotes : (typeof postObj.likes === 'number' ? postObj.likes : 0) });
      } else {
        await this.convexMutation('forumReplies:upvote', ({ replyId: itemId } as unknown as Record<string, unknown>), context);
        const reply = await this.convexQuery('forumReplies:get', { replyId: itemId }, context);
        const replyObj = reply && typeof reply === 'object' && reply !== null ? reply as Record<string, unknown> : {};
        return this.success({ upvotes: typeof replyObj.upvotes === 'number' ? replyObj.upvotes : 0 });
      }
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to upvote');
      log.error('Failed to upvote', { error: errorMessage, itemType, itemId, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Mark a reply as accepted answer
   */
  async acceptAnswer(
    postId: string,
    replyId: string,
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<{ accepted: boolean }>> {
    try {
      // Verify user owns the post
      const post = await this.convexQuery('forumPosts:get', { postId }, context);
      const postObj = post && typeof post === 'object' && post !== null ? post as Record<string, unknown> : {};
      if (postObj.userId !== userId) {
        return this.error('Only post author can accept answers', ErrorCode.FORBIDDEN, context);
      }

      // Mark reply as accepted
      await this.convexMutation('forumReplies:accept', ({ replyId } as unknown as Record<string, unknown>), context);
      
      // Mark post as answered
      await this.convexMutation('forumPosts:markAnswered', ({ postId } as unknown as Record<string, unknown>), context);

      return this.success({ accepted: true });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to accept answer');
      log.error('Failed to accept answer', { error: errorMessage, postId, replyId, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Create a live session
   */
  async createLiveSession(
    title: string,
    hostId: string,
    courseSlug: string,
    type: 'office_hours' | 'study_group' | 'tutoring',
    scheduledAt?: number,
    context?: AgentContext
  ): Promise<AgentResult<{ roomId: string }>> {
    try {
      const roomId = `room-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      await this.convexMutation('liveSessions:create', {
        roomId,
        title,
        hostId,
        participantIds: [hostId],
        courseSlug,
        scheduledAt: scheduledAt || Date.now(),
        type
      }, context);

      return this.success({ roomId });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to create live session');
      log.error('Failed to create live session', { error: errorMessage, title, hostId, courseSlug, type, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get live sessions for a course
   */
  async getLiveSessions(
    courseSlug: string,
    context?: AgentContext
  ): Promise<AgentResult<any[]>> {
    try {
      const sessions = await this.convexQuery('liveSessions:getByCourse', {
        courseSlug
      }, context);

      const sessionsArray = Array.isArray(sessions) ? sessions : [];
      return this.success(sessionsArray);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get live sessions');
      log.error('Failed to get live sessions', { error: errorMessage, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Search forum posts
   */
  async searchPosts(
    query: string,
    courseSlug?: string,
    tags?: string[],
    limit: number = 20,
    context?: AgentContext
  ): Promise<AgentResult<any[]>> {
    try {
      // Use retrieval agent for semantic search
      const searchResult = await this.executeViaSutradhar(
        'retrieval-agent',
        'search',
        {
          query,
          maxResults: limit,
          filters: {
            courseSlug,
            tags
          }
        },
        context
      );

      if (!searchResult.success) {
        // Fallback to simple query
        const posts = await this.convexQuery('forumPosts:search', {
          query,
          courseSlug,
          tags,
          limit
        }, context);
        const postsArray = Array.isArray(posts) ? posts : [];
        return this.success(postsArray);
      }

      // Extract post IDs from search results and fetch full posts
      const postIds = searchResult.data?.snippets?.map((s: any) => s.id) || [];
      const posts = await this.convexQuery('forumPosts:getByIds', { postIds }, context);
      const postsArray = Array.isArray(posts) ? posts : [];

      return this.success(postsArray as any[]);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to search posts');
      log.error('Failed to search posts', { error: errorMessage, query, courseSlug, tags, limit, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}

