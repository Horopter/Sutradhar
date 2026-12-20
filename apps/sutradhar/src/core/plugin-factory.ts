/**
 * Plugin Factory - Creates plugin instances based on configuration
 */

import { IPlugin, PluginConfig } from './types';
import { pluginRegistry } from './plugin-registry';
import { env } from '../env';

import { EmailMockPlugin } from './mocks/email-mock-plugin';
import { ActionMockPlugin } from './mocks/action-mock-plugin';
import { LLMMockPlugin } from './mocks/llm-mock-plugin';
import { RetrievalMockPlugin } from './mocks/retrieval-mock-plugin';
import { DataMockPlugin } from './mocks/data-mock-plugin';
import { ConvexPlugin } from './plugins/convex-plugin';
import { HyperspellPlugin } from './plugins/hyperspell-plugin';
import { LocalVectorPlugin } from './plugins/local-vector-plugin';
import { ComposioPlugin } from './plugins/composio-plugin';

import { log } from '../log';

/**
 * Determine if a plugin should use mock mode
 */
function shouldUseMock(pluginName: string, config: PluginConfig): boolean {
  if (config.mock !== undefined) {
    return config.mock;
  }

  switch (pluginName) {
    case 'email':
      return !env.AGENTMAIL_API_KEY;
    case 'action':
      return String(env.MOCK_ACTIONS || 'false').toLowerCase() === 'true' || !(env.RUBE_API_KEY || env.RUBE_PROJECT_ID || env.COMPOSIO_API_KEY);
    case 'llm':
      return String(env.MOCK_LLM || 'false').toLowerCase() === 'true';
    case 'retrieval':
      // Use mock only if explicitly set
      // Local Vector DB is the default (no API key needed)
      const mockRetrieval = String(env.MOCK_RETRIEVAL || 'false').toLowerCase() === 'true';
      return mockRetrieval;
    case 'data':
      return !env.CONVEX_URL;
    default:
      return false;
  }
}

/**
 * Create plugin instance
 */
function createPlugin(pluginName: string, config: PluginConfig): IPlugin {
  const useMock = shouldUseMock(pluginName, config);

  switch (pluginName) {
    case 'email':
      return new EmailMockPlugin({ ...config, mock: useMock });

    case 'action':
      // Use Composio plugin if API key is configured, otherwise use mock
      if (useMock) {
        return new ActionMockPlugin({ ...config, mock: useMock });
      }
      return new ComposioPlugin({ ...config, mock: false });

    case 'llm':
      return new LLMMockPlugin({ ...config, mock: useMock, defaultProvider: env.LLM_DEFAULT_PROVIDER });

    case 'retrieval':
      // Default: Local Vector DB (works offline, no API key needed)
      // Fallback chain: Local Vector DB → Hyperspell (if available) → Mock
      if (useMock) {
        return new RetrievalMockPlugin({ ...config, mock: useMock });
      }
      
      // Default to local vector database (no external dependencies)
      return new LocalVectorPlugin({ ...config, mock: false });
      
      // Note: Hyperspell can be used as an optional enhancement if API key is available
      // but Local Vector DB is the primary/default solution

    case 'data':
      return useMock
        ? new DataMockPlugin({ ...config, mock: true })
        : new ConvexPlugin({ ...config, mock: false });

    default:
      throw new Error(`Unknown plugin: ${pluginName}`);
  }
}

/**
 * Initialize all plugins
 */
export async function initializePlugins(): Promise<void> {
  log.info('Initializing plugins...');

  const plugins = [
    {
      name: 'email',
      config: {
        enabled: true,
        fromAddress: env.AGENTMAIL_FROM_ADDRESS,
        fromName: env.AGENTMAIL_FROM_NAME,
      } as PluginConfig,
    },
    {
      name: 'action',
      config: {
        enabled: true,
      } as PluginConfig,
    },
    {
      name: 'llm',
      config: {
        enabled: true,
      } as PluginConfig,
    },
    {
      name: 'retrieval',
      config: {
        enabled: true,
      } as PluginConfig,
    },
    {
      name: 'data',
      config: {
        enabled: true,
      } as PluginConfig,
    },
  ];

  for (const { name, config } of plugins) {
    try {
      log.debug(`Creating plugin: ${name}`, { config: { enabled: config.enabled } });
      const plugin = createPlugin(name, config);
      pluginRegistry.register(name, plugin, config);
      log.info(`Plugin configured: ${name} (${shouldUseMock(name, config) ? 'mock' : 'real'})`);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      log.error(`Failed to create plugin ${name}`, {
        error: errorMessage,
        stack: errorStack,
        errorObject: error,
      });
      // Don't throw - continue with other plugins
      // But log to stderr for visibility
      console.error(`ERROR: Failed to create plugin ${name}:`, errorMessage);
      if (errorStack) {
        console.error('Stack:', errorStack);
      }
    }
  }

  log.info('Plugins initialized');
}

/**
 * Shutdown all plugins gracefully
 */
export async function shutdownPlugins(): Promise<void> {
  log.info('Shutting down plugins...');
  await pluginRegistry.shutdown();
  log.info('Plugins shut down');
}
