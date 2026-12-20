/**
 * Notification Agent - Optimus Layer
 * Uses Sutradhar orchestrator for notifications
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

export class NotificationAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('NotificationAgent', 'Handles forum posts and notifications', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  async postToForum(text: string, url?: string, context?: AgentContext): Promise<AgentResult<{ screenshot?: string; url?: string }>> {
    try {
      // Use Sutradhar action agent for browser automation (Composio supports browser actions)
      // For now, post to internal forum via social agent
      if (url) {
        // External forum - use browser automation via action agent
        const browserResult = await this.executeViaSutradhar(
          'action-agent',
          'execute',
          {
            actionType: 'browser',
            payload: {
              action: 'post',
              url: url,
              text: text,
              sessionId: context?.sessionId
            }
          },
          context
        );

        if (browserResult.success && browserResult.data) {
          return this.success({
            screenshot: browserResult.data.screenshot,
            url: browserResult.data.url || url
          });
        }
      }

      // Fallback: Post to internal forum via social agent
      const forumResult = await this.executeViaSutradhar(
        'data-agent',
        'mutation',
        {
          path: 'forumPosts:create',
          args: {
            userId: context?.userId || 'anonymous',
            text: text,
            url: url || '',
            createdAt: Date.now()
          }
        },
        context
      );

      if (forumResult.success && forumResult.data) {
        return this.success({
          url: `/forum?postId=${forumResult.data.id}`
        });
      }

      return this.error('Failed to post to forum');
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to post to forum');
      log.error('Failed to post to forum', { error: errorMessage, url, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  async sendSlackMessage(text: string, channelId?: string, context?: AgentContext): Promise<AgentResult<{ messageId: string }>> {
    try {
      // Use Sutradhar action agent for Slack
      const result = await this.executeViaSutradhar(
        'action-agent',
        'execute',
        {
          actionType: 'slack',
          payload: {
            text,
            channelId: channelId || 'general',
            sessionId: context?.sessionId,
          },
        },
        context
      );

      if (!result.success) {
        return this.error(result.error || 'Failed to send Slack message');
      }

      return this.success({
        messageId: result.data?.messageId || 'unknown',
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to send Slack message');
      log.error('Failed to send Slack message', { error: errorMessage, channelId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}
