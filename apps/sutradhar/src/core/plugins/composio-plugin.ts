/**
 * Composio Plugin - Real integration with Composio SDK for Slack, GitHub, Calendar
 */

import { BaseMockPlugin } from '../mocks/base-mock-plugin';
import {
  IActionPlugin,
  ActionType,
  BaseActionPayload,
  SlackActionPayload,
  CalendarActionPayload,
  GitHubActionPayload,
  ForumActionPayload,
  ActionResponse,
} from '../interfaces/action-plugin.interface';
import { PluginConfig, PluginMetadata, PluginResult } from '../types';
import { env } from '../../env';
import { log } from '../../log';

export class ComposioPlugin extends BaseMockPlugin implements IActionPlugin {
  readonly metadata: PluginMetadata = {
    name: 'composio-plugin',
    version: '1.0.0',
    description: 'Composio integration for Slack, GitHub, Calendar actions',
    capabilities: ['slack', 'calendar', 'github', 'forum'],
  };

  readonly config: PluginConfig;
  private composioClient: any = null;

  constructor(config: PluginConfig) {
    super();
    this.config = config;
  }

  async initialize(config: PluginConfig): Promise<void> {
    await super.initialize(config);
    
    if (!env.COMPOSIO_API_KEY) {
      log.warn('Composio API key not configured, plugin will use mock mode');
      this.initialized = false;
      return;
    }

    try {
      // Dynamic import of Composio SDK
      const composioModule = await import('composio-core');
      const Composio = composioModule.Composio || composioModule.default?.Composio || composioModule.default;
      
      if (!Composio) {
        throw new Error('Composio class not found in composio-core module');
      }
      
      this.composioClient = new Composio({
        apiKey: env.COMPOSIO_API_KEY,
      });
      
      this.initialized = true;
      log.info('Composio plugin initialized successfully');
    } catch (error) {
      log.error('Failed to initialize Composio plugin', error);
      this.initialized = false;
    }
  }

  listSupportedActions(): ActionType[] {
    return ['slack', 'calendar', 'github', 'forum'];
  }

  validateAction(type: ActionType, payload: any): boolean {
    switch (type) {
      case 'slack':
        return !!payload?.text;
      case 'calendar':
        return !!payload?.title && !!payload?.startISO && !!payload?.endISO;
      case 'github':
        return !!payload?.title;
      case 'forum':
        return !!payload?.text;
      default:
        return false;
    }
  }

  async executeAction<T extends BaseActionPayload>(
    type: ActionType,
    payload: T
  ): Promise<PluginResult<ActionResponse>> {
    if (!this.initialized || !this.composioClient) {
      log.warn('Composio not initialized, falling back to mock');
      return this.mockSuccess<ActionResponse>({
        ok: true,
        data: { note: 'Composio not configured, using mock response' },
      });
    }

    if (!this.validateAction(type, payload)) {
      return this.mockError(`Invalid ${type} payload`);
    }

    try {
      switch (type) {
        case 'slack':
          return await this.executeSlackAction(payload as unknown as SlackActionPayload);
        case 'calendar':
          return await this.executeCalendarAction(payload as unknown as CalendarActionPayload);
        case 'github':
          return await this.executeGitHubAction(payload as unknown as GitHubActionPayload);
        case 'forum':
          return await this.executeForumAction(payload as unknown as ForumActionPayload);
        default:
          return this.mockError(`Unsupported action type: ${type}`);
      }
    } catch (error: any) {
      log.error(`Composio action execution failed: ${type}`, error);
      return {
        ok: false,
        mocked: false,
        error: error.message || `Failed to execute ${type} action`,
      };
    }
  }

  private async executeSlackAction(
    payload: SlackActionPayload
  ): Promise<PluginResult<ActionResponse>> {
    try {
      const connectedAccountId = env.SLACK_CONNECTED_ACCOUNT_ID;
      if (!connectedAccountId) {
        return {
          ok: false,
          mocked: false,
          error: 'SLACK_CONNECTED_ACCOUNT_ID not configured',
        };
      }

      const channelId = payload.channelId || env.SLACK_CHANNEL_ID || 'general';
      
      const result = await this.composioClient.executeAction({
        app: 'slack',
        action: 'send_message',
        connectedAccountId,
        parameters: {
          channel: channelId,
          text: payload.text,
        },
      });

      return {
        ok: true,
        mocked: false,
        data: {
          ok: true,
          data: {
            ts: result.ts || Date.now().toString(),
            channel: channelId,
            message: {
              text: payload.text,
              permalink: result.permalink || `https://slack.com/archives/${channelId}/p${Date.now()}`,
            },
            messageId: result.ts || Date.now().toString(),
          } as any,
        },
      };
    } catch (error: any) {
      log.error('Slack action execution failed', error);
      return {
        ok: false,
        mocked: false,
        error: error.message || 'Failed to send Slack message',
      };
    }
  }

  private async executeCalendarAction(
    payload: CalendarActionPayload
  ): Promise<PluginResult<ActionResponse>> {
    try {
      const connectedAccountId = env.GCAL_CONNECTED_ACCOUNT_ID;
      if (!connectedAccountId) {
        return {
          ok: false,
          mocked: false,
          error: 'GCAL_CONNECTED_ACCOUNT_ID not configured',
        };
      }

      const calendarId = payload.calendarId || env.GCAL_CALENDAR_ID || 'primary';
      
      const result = await this.composioClient.executeAction({
        app: 'googlecalendar',
        action: 'create_event',
        connectedAccountId,
        parameters: {
          calendarId,
          summary: payload.title,
          description: payload.description || '',
          start: {
            dateTime: payload.startISO,
            timeZone: 'UTC',
          },
          end: {
            dateTime: payload.endISO,
            timeZone: 'UTC',
          },
        },
      });

      return {
        ok: true,
        mocked: false,
        data: {
          ok: true,
          data: {
            id: result.id || result.eventId,
            summary: payload.title,
            start: { dateTime: payload.startISO },
            end: { dateTime: payload.endISO },
            htmlLink: result.htmlLink || result.html_link || `https://calendar.google.com/calendar/event?eid=${result.id}`,
            description: payload.description || '',
          } as any,
        },
      };
    } catch (error: any) {
      log.error('Calendar action execution failed', error);
      return {
        ok: false,
        mocked: false,
        error: error.message || 'Failed to create calendar event',
      };
    }
  }

  private async executeGitHubAction(
    payload: GitHubActionPayload
  ): Promise<PluginResult<ActionResponse>> {
    try {
      const connectedAccountId = env.GITHUB_CONNECTED_ACCOUNT_ID;
      if (!connectedAccountId) {
        return {
          ok: false,
          mocked: false,
          error: 'GITHUB_CONNECTED_ACCOUNT_ID not configured',
        };
      }

      const repoSlug = payload.repoSlug || env.GITHUB_REPO_SLUG;
      if (!repoSlug) {
        return {
          ok: false,
          mocked: false,
          error: 'GITHUB_REPO_SLUG not configured',
        };
      }

      const [owner, repo] = repoSlug.split('/');
      if (!owner || !repo) {
        return {
          ok: false,
          mocked: false,
          error: 'Invalid GITHUB_REPO_SLUG format. Expected: owner/repo',
        };
      }

      const result = await this.composioClient.executeAction({
        app: 'github',
        action: 'create_issue',
        connectedAccountId,
        parameters: {
          owner,
          repo,
          title: payload.title,
          body: payload.body || '',
        },
      });

      return {
        ok: true,
        mocked: false,
        data: {
          ok: true,
          data: {
            number: result.number || result.issue_number,
            title: payload.title,
            body: payload.body || '',
            html_url: result.html_url || `https://github.com/${repoSlug}/issues/${result.number}`,
            url: result.url || `https://api.github.com/repos/${repoSlug}/issues/${result.number}`,
            state: result.state || 'open',
          } as any,
        },
      };
    } catch (error: any) {
      log.error('GitHub action execution failed', error);
      return {
        ok: false,
        mocked: false,
        error: error.message || 'Failed to create GitHub issue',
      };
    }
  }

  private async executeForumAction(
    payload: ForumActionPayload
  ): Promise<PluginResult<ActionResponse>> {
    // Forum actions are not directly supported by Composio
    // This would require browser automation which Composio can do
    // For now, return a mock response
    log.warn('Forum action not fully implemented via Composio');
    return this.mockSuccess<ActionResponse>({
      ok: true,
      data: {
        ok: true,
        url: payload.url || 'https://forum.example.com',
        postId: this.generateId('post'),
      },
    });
  }

  async healthCheck(): Promise<import('../types').HealthStatus> {
    const baseHealth = await super.healthCheck();
    
    if (!this.initialized) {
      return {
        healthy: false,
        status: 'degraded',
        message: 'Composio not initialized (API key missing or initialization failed)',
        details: {
          ...baseHealth.details,
          composioInitialized: false,
        },
      };
    }

    return {
      healthy: true,
      status: 'healthy',
      message: 'Composio plugin is operational',
      details: {
        ...baseHealth.details,
        composioInitialized: true,
        supportedActions: this.listSupportedActions(),
      },
    };
  }
}

