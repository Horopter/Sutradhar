/**
 * Sutradhar Orchestrator Server
 * Pure agent orchestration engine - agent agnostic
 */

import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import { orchestratorRoutes } from './routes/orchestrator';
import { orchestrator } from './orchestrator/orchestrator';
import { initializePlugins } from './core/plugin-factory';
import { AgentDefinition } from './orchestrator/types';
import { EmailAgent } from './agents/email-agent';
import { ActionAgent } from './agents/action-agent';
import { LLMAgent } from './agents/llm-agent';
import { RetrievalAgent } from './agents/retrieval-agent';
import { DataAgent } from './agents/data-agent';
import { SentinelAgent } from './agents/sentinel-agent';
import { PIIAgent } from './agents/pii-agent';
import { OCRAgent } from './agents/ocr-agent';
import VoiceAgent from './agents/voice-agent';
import { log } from './log';

// Log startup immediately - this will help us see where it crashes
console.log('[DEBUG] ✅ Sutradhar server.ts module loaded');
try {
  log.info('Sutradhar server module loaded');
  console.log('[DEBUG] ✅ Logger initialized');
} catch (logError: unknown) {
  console.error('[DEBUG] ❌ Logger failed:', logError instanceof Error ? logError.message : String(logError));
}

console.log('[DEBUG] Creating Express app...');
const app = express();
const PORT = process.env.SUTRADHAR_PORT ? parseInt(process.env.SUTRADHAR_PORT, 10) : 3999;
console.log('[DEBUG] ✅ Express app created, PORT:', PORT);

try {
  log.info('Express app created', { port: PORT });
} catch (e) {
  console.log('[DEBUG] Log call failed (non-critical)');
}

// Middleware
app.use(cors());
app.use(compression());
app.use(bodyParser.json());
app.use(morgan('combined'));

// Health check
app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'sutradhar-orchestrator' });
});

// Orchestrator API
app.use('/orchestrator', orchestratorRoutes);

// Agent definitions - create with error handling
// LEAVE-ONE-OUT TESTING: Set TEST_AGENT to test one agent at a time
// Set to 'all' to enable all agents, or a specific agent ID to test only that one
const TEST_AGENT = process.env.TEST_AGENT || 'all'; // 'all', 'email-agent', 'action-agent', etc.

console.log(`[DEBUG] Creating agent instances (TEST_AGENT=${TEST_AGENT})...`);
const agentDefinitions: AgentDefinition[] = [];

// Helper to safely create agent
function createAgent(name: string, factory: () => any) {
  try {
    console.log(`[DEBUG] Creating ${name}...`);
    const agent = factory();
    console.log(`[DEBUG] ✅ ${name} created`);
    return agent;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error(`[DEBUG] ❌ Failed to create ${name}:`, errorMessage);
    if (errorStack) {
      console.error(`[DEBUG] Stack for ${name}:`, errorStack);
    }
    throw error; // Re-throw to fail fast
  }
}

// Helper to conditionally add agent
function addAgentIfEnabled(agentId: string, definition: any) {
  if (TEST_AGENT === 'all' || TEST_AGENT === agentId) {
    agentDefinitions.push(definition);
    console.log(`[DEBUG] ✅ Added ${agentId} to agent definitions`);
  } else {
    console.log(`[DEBUG] ⏭️  Skipped ${agentId} (TEST_AGENT=${TEST_AGENT})`);
  }
}

try {
  addAgentIfEnabled('email-agent', {
    id: 'email-agent',
    type: 'email',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('EmailAgent', () => new EmailAgent()),
    capabilities: ['send', 'resolveInboxId'],
  });
  
  addAgentIfEnabled('action-agent', {
    id: 'action-agent',
    type: 'action',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('ActionAgent', () => new ActionAgent()),
    capabilities: ['execute', 'listBySession'],
  });
  
  addAgentIfEnabled('llm-agent', {
    id: 'llm-agent',
    type: 'llm',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('LLMAgent', () => new LLMAgent()),
    capabilities: ['chat'],
  });
  
  addAgentIfEnabled('retrieval-agent', {
    id: 'retrieval-agent',
    type: 'retrieval',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('RetrievalAgent', () => new RetrievalAgent()),
    capabilities: ['search', 'index', 'getStatus'],
  });
  
  addAgentIfEnabled('data-agent', {
    id: 'data-agent',
    type: 'data',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('DataAgent', () => new DataAgent()),
    capabilities: ['query', 'mutation', 'batchQuery'],
  });
  
  addAgentIfEnabled('sentinel-agent', {
    id: 'sentinel-agent',
    type: 'sentinel',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('SentinelAgent', () => new SentinelAgent()),
    capabilities: ['check', 'getMetrics', 'clearMetrics'],
  });
  
  addAgentIfEnabled('pii-agent', {
    id: 'pii-agent',
    type: 'pii',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('PIIAgent', () => new PIIAgent()),
    capabilities: ['anonymize', 'containsPII'],
  });
  
  addAgentIfEnabled('ocr-agent', {
    id: 'ocr-agent',
    type: 'ocr',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('OCRAgent', () => new OCRAgent()),
    capabilities: ['extractText', 'extractFromImage', 'extractFromPDF', 'detectLanguage', 'isHandwriting'],
  });
  
  addAgentIfEnabled('voice-agent', {
    id: 'voice-agent',
    type: 'voice',
    version: '1.0.0',
    runtime: 'in-process' as const,
    implementation: createAgent('VoiceAgent', () => new VoiceAgent()),
    capabilities: ['tts', 'stt', 'transcribe', 'synthesize'],
  });
  
  console.log(`[DEBUG] ✅ Agent creation complete: ${agentDefinitions.length} agent(s) enabled`);
  if (agentDefinitions.length === 0) {
    console.error('[DEBUG] ❌ WARNING: No agents enabled! Set TEST_AGENT=all or a specific agent ID');
  }
} catch (agentError: unknown) {
  const errorMessage = agentError instanceof Error ? agentError.message : String(agentError);
  const errorStack = agentError instanceof Error ? agentError.stack : undefined;
  console.error('[DEBUG] ❌ FATAL: Failed to create agents:', errorMessage);
  if (errorStack) {
    console.error('[DEBUG] Stack:', errorStack);
  }
  process.exit(1);
}

// Initialize plugins and register agents on startup
(async () => {
  try {
    console.log('[DEBUG] ===== Starting Sutradhar initialization =====');
    
    console.log('[DEBUG] Step 1: Environment check...');
    try {
      log.info('Starting Sutradhar initialization...');
      log.debug('Environment check', {
        nodeEnv: process.env.NODE_ENV,
        convexUrl: process.env.CONVEX_URL ? 'set' : 'not set',
        openaiKey: process.env.OPENAI_API_KEY ? 'set' : 'not set',
      });
      console.log('[DEBUG] ✅ Environment check complete');
    } catch (e) {
      console.log('[DEBUG] ⚠️ Log call failed (non-critical)');
    }

    console.log('[DEBUG] Step 2: Initializing plugins...');
    try {
      await initializePlugins();
      console.log('[DEBUG] ✅ Plugins initialized successfully');
      try {
        log.info('Plugins initialized successfully');
      } catch (e) {
        console.log('[DEBUG] Log call failed (non-critical)');
      }
    } catch (pluginError: unknown) {
      const errorMessage = pluginError instanceof Error ? pluginError.message : String(pluginError);
      const errorStack = pluginError instanceof Error ? pluginError.stack : undefined;
      console.error('[DEBUG] ❌ Plugin initialization failed:', errorMessage);
      if (errorStack) {
        console.error('[DEBUG] Stack:', errorStack);
      }
      throw pluginError;
    }

    console.log(`[DEBUG] Step 3: Registering ${agentDefinitions.length} agents...`);
    const registeredAgents: string[] = [];
    const failedAgents: Array<{ id: string; error: string }> = [];
    
    // Register all agents
    for (const definition of agentDefinitions) {
      try {
        console.log(`[DEBUG]   Registering agent: ${definition.id} (${definition.type})...`);
        try {
          log.debug(`Registering agent: ${definition.id}`, { type: definition.type });
        } catch (e) {
          // Non-critical
        }
        
        await orchestrator.registerAgent(definition);
        registeredAgents.push(definition.id);
        console.log(`[DEBUG]   ✅ Agent registered: ${definition.id}`);
        
        try {
          log.debug(`Agent registered: ${definition.id}`);
        } catch (e) {
          // Non-critical
        }
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorStack = error instanceof Error ? error.stack : undefined;
        failedAgents.push({ id: definition.id, error: errorMessage });
        
        console.error(`[DEBUG]   ❌ Failed to register agent ${definition.id}:`, errorMessage);
        if (errorStack) {
          console.error(`[DEBUG]   Stack for ${definition.id}:`, errorStack);
        }
        
        try {
          log.error(`Failed to register agent ${definition.id}`, {
            error: errorMessage,
            agentId: definition.id,
            agentType: definition.type,
          });
        } catch (e) {
          // Non-critical
        }
        // Continue with other agents
      }
    }

    console.log(`[DEBUG] ✅ Agent registration complete: ${registeredAgents.length} succeeded, ${failedAgents.length} failed`);
    if (failedAgents.length > 0) {
      console.error('[DEBUG] Failed agents:', failedAgents.map(a => `${a.id}: ${a.error}`).join(', '));
    }
    
    try {
      log.info('Agents registered with orchestrator', {
        agents: registeredAgents,
        total: agentDefinitions.length,
        succeeded: registeredAgents.length,
        failed: failedAgents.length,
      });
    } catch (e) {
      console.log('[DEBUG] Log call failed (non-critical)');
    }
    
    console.log('[DEBUG] ===== Sutradhar initialization complete =====');
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    console.error('[DEBUG] ===== FATAL ERROR =====');
    console.error('[DEBUG] Failed to initialize Sutradhar:', errorMessage);
    if (errorStack) {
      console.error('[DEBUG] Stack trace:', errorStack);
    }
    
    try {
      log.error('Failed to initialize plugins or register agents', {
        error: errorMessage,
        stack: errorStack,
        errorObject: error,
      });
    } catch (e) {
      // Even logging failed
    }
    
    process.exit(1);
  }
})();

// Start server
app.listen(PORT, () => {
  log.info('Sutradhar Orchestrator server started', { 
    port: PORT,
    orchestratorApi: `http://localhost:${PORT}/orchestrator`,
    healthCheck: `http://localhost:${PORT}/health`
  });
  console.log(`✅ Sutradhar Orchestrator running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   API: http://localhost:${PORT}/orchestrator`);
});

// Handle uncaught errors
process.on('uncaughtException', (error: Error) => {
  log.error('Uncaught exception', { error: error.message, stack: error.stack });
  console.error('FATAL: Uncaught exception:', error.message);
  console.error('Stack:', error.stack);
  // Don't exit - let the process continue but log the error
});

process.on('unhandledRejection', (reason: unknown, promise: Promise<any>) => {
  const errorMessage = reason instanceof Error ? reason.message : String(reason);
  const errorStack = reason instanceof Error ? reason.stack : undefined;
  log.error('Unhandled promise rejection', { error: errorMessage, stack: errorStack });
  console.error('FATAL: Unhandled promise rejection:', errorMessage);
  if (errorStack) {
    console.error('Stack:', errorStack);
  }
  // Don't exit - let the process continue but log the error
});

export { app };
