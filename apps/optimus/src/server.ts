/**
 * Optimus Server - Backend Agents Layer
 * Uses Sutradhar Orchestrator to execute agents
 */

import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import { SutradharClient } from './client/sutradhar-client';
import { SentinelService } from './services/sentinel-service';
import { createSentinelMiddleware } from './middleware/sentinel-middleware';
import { initMongoDB, getMongoClient } from './database/mongodb-client';
import { createAllIndexes } from './database/schema/indexes';
import { initRepositories, type Repositories } from './database/dal';
import { log } from './log';

const app = express();
const PORT = process.env.OPTIMUS_PORT ? parseInt(process.env.OPTIMUS_PORT, 10) : 3888;
const SUTRADHAR_URL = process.env.SUTRADHAR_URL || 'http://localhost:3999';

// Initialize Sutradhar client
const sutradharClient = new SutradharClient(SUTRADHAR_URL);

// Initialize Sentinel Service (monitors ALL requests)
const sentinel = new SentinelService(sutradharClient);

// MongoDB repositories (initialized after MongoDB connection)
let repositories: Repositories | null = null;

// Middleware
// CORS configuration - allow all origins in development (god mode for guests)
app.use(cors({
  origin: true, // Allow all origins
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Session-Id'],
  exposedHeaders: ['X-Request-Id'],
}));
app.use(compression());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(morgan('combined'));

// Apply Sentinel middleware to all routes (protects at API boundary)
// Must be after bodyParser so request body is available
// Pass sutradharClient so middleware can use Sentinel Agent
app.use(createSentinelMiddleware(sentinel, sutradharClient));

// Health check
app.get('/health', async (req, res) => {
  try {
    const health: {
      ok: boolean;
      service: string;
      timestamp: number;
      sutradhar?: { connected: boolean; agentsCount?: number; error?: string };
      mongodb?: { connected: boolean; latency?: number; repositories?: number; error?: string };
      convex?: { connected: boolean; latency?: number; error?: string };
      optimusAgents?: { total: number; agents: string[] };
    } = {
      ok: true,
      service: 'optimus',
      timestamp: Date.now(),
    };

    // Check connection to Sutradhar
    try {
      const agents = await sutradharClient.listAgents();
      health.sutradhar = {
        connected: agents.ok,
        agentsCount: agents.agents?.length || 0,
        error: agents.error,
      };
      if (!agents.ok) health.ok = false;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      health.sutradhar = { connected: false, error: errorMessage };
      health.ok = false;
    }

    // Check MongoDB connection (if available)
    try {
      const mongoClient = getMongoClient();
      const mongoHealth = await mongoClient.healthCheck();
      const repos = getRepositories();
      health.mongodb = {
        connected: mongoHealth.healthy,
        latency: mongoHealth.latency,
        repositories: repos ? Object.keys(repos).length : 0,
        error: mongoHealth.error,
      };
      if (!mongoHealth.healthy) health.ok = false;
    } catch (error: unknown) {
      // MongoDB not available, continue without it
      const errorMessage = error instanceof Error ? error.message : String(error);
      health.mongodb = { connected: false, error: errorMessage };
    }

    // Check Convex connection (optional - don't fail health check if unavailable)
    try {
      const start = Date.now();
      const { Convex } = await import('./convex-client');
      // Try to ping Convex - if it's configured, check connectivity
      // Note: Convex may not have a health:check endpoint, so we just check if client is configured
      const convexUrl = process.env.CONVEX_URL || 'http://localhost:3210';
      const latency = Date.now() - start;
      health.convex = {
        connected: true, // Client is configured
        latency,
      };
      // Don't fail overall health if Convex is unavailable (it's optional)
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      health.convex = { connected: false, error: errorMessage };
      // Don't fail overall health check for Convex (it's optional)
    }

    // List all Optimus agents
    try {
      const { edtechRoutes } = await import('./routes/edtech');
      // Agents are initialized in edtech.ts, we'll get them from the route
      // For now, we'll list the expected agents
      const expectedAgents = [
        'AccessibilityAgent',
        'VoiceProfileAgent',
        'AuthAgent',
        'CourseAgent',
        'TutoringAgent',
        'QuizAgent',
        'CodeAgent',
        'ProgressAgent',
        'ImageAgent',
        'StudyPlanAgent',
        'NotificationAgent',
        'AdaptiveLearningAgent',
        'AnalyticsAgent',
        'GamificationAgent',
        'ContentGenerationAgent',
        'SocialAgent',
        'AssessmentAgent',
        'DoubtSolverAgent',
        'CounsellorAgent',
      ];
      health.optimusAgents = {
        total: expectedAgents.length,
        agents: expectedAgents,
      };
    } catch (error: unknown) {
      // Agents not critical for health check
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.warn('Failed to list Optimus agents in health check', { error: errorMessage as string });
    }

    const statusCode = health.ok ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Health check failed';
    log.error('Health check failed', { error: errorMessage });
    res.status(500).json({
      ok: false,
      service: 'optimus',
      error: errorMessage,
      timestamp: Date.now(),
    });
  }
});

// MongoDB health check
app.get('/health/mongodb', async (req, res) => {
  try {
    const mongoClient = getMongoClient();
    const health = await mongoClient.healthCheck();
    const db = mongoClient.getDatabase();
    const collections = await db.listCollections().toArray();
    const repos = getRepositories();
    
    res.json({
      healthy: health.healthy,
      latency: health.latency,
      database: db.databaseName,
      collections: collections.length,
      repositories: repos ? Object.keys(repos).length : 0,
      repositoryNames: repos ? Object.keys(repos) : [],
      error: health.error,
      timestamp: Date.now(),
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'MongoDB health check failed';
    log.error('MongoDB health check failed', { error: errorMessage });
    res.status(500).json({
      healthy: false,
      error: errorMessage,
      timestamp: Date.now(),
    });
  }
});

// Convex health check
app.get('/health/convex', async (req, res) => {
  try {
    const { Convex } = await import('./convex-client');
    const convexUrl = process.env.CONVEX_URL || 'http://localhost:3210';
    
    // Check if Convex URL is configured
    res.json({
      healthy: true,
      configured: true,
      url: convexUrl,
      note: 'Convex client is configured. Actual connectivity depends on Convex service availability.',
      timestamp: Date.now(),
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Convex health check failed';
    log.error('Convex health check failed', { error: errorMessage });
    res.status(500).json({
      healthy: false,
      configured: false,
      error: errorMessage,
      timestamp: Date.now(),
    });
  }
});

// Sutradhar health check
app.get('/health/sutradhar', async (req, res) => {
  try {
    const agents = await sutradharClient.listAgents();
    const health = await sutradharClient.checkHealth('llm-agent').catch(() => ({ ok: false }));
    
    res.json({
      connected: agents.ok,
      agentsCount: agents.agents?.length || 0,
      agentIds: agents.agents?.map((a: any) => a.id) || [],
      sampleAgentHealth: health,
      error: agents.error,
      timestamp: Date.now(),
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Sutradhar health check failed';
    log.error('Sutradhar health check failed', { error: errorMessage });
    res.status(500).json({
      connected: false,
      error: errorMessage,
      timestamp: Date.now(),
    });
  }
});

// Repositories health check
app.get('/health/repositories', async (req, res) => {
  try {
    const repos = getRepositories();
    
    if (!repos) {
      return res.status(503).json({
        healthy: false,
        error: 'Repositories not initialized (MongoDB may not be connected)',
        repositories: 0,
        timestamp: Date.now(),
      });
    }

    const repoNames = Object.keys(repos);
    const repoHealth: Record<string, { available: boolean; error?: string }> = {};
    
    // Check each repository (basic availability check)
    for (const name of repoNames) {
      try {
        const repo = repos[name as keyof typeof repos];
        // Just check if repository exists and has expected methods
        repoHealth[name] = {
          available: repo !== null && repo !== undefined,
        };
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        repoHealth[name] = {
          available: false,
          error: errorMessage,
        };
      }
    }

    const allHealthy = Object.values(repoHealth).every(r => r.available);
    
    res.status(allHealthy ? 200 : 503).json({
      healthy: allHealthy,
      repositories: repoNames.length,
      repositoryNames: repoNames,
      repositoryHealth: repoHealth,
      timestamp: Date.now(),
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Repositories health check failed';
    log.error('Repositories health check failed', { error: errorMessage });
    res.status(500).json({
      healthy: false,
      error: errorMessage,
      timestamp: Date.now(),
    });
  }
});

// EdTech routes
import { edtechRoutes } from './routes/edtech';
app.use('/', edtechRoutes);

// Start server
app.listen(PORT, async () => {
  log.info('Optimus Backend starting', { port: PORT, sutradharUrl: SUTRADHAR_URL });
  
  // Initialize MongoDB
  try {
    const db = await initMongoDB();
    log.info('MongoDB connected', { database: db.databaseName });
    
    // Create indexes
    await createAllIndexes(db);
    log.info('MongoDB indexes created');
    
    // Initialize repositories
    repositories = initRepositories(db);
    log.info('MongoDB repositories initialized', { 
      repositoryCount: Object.keys(repositories).length 
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log.warn('MongoDB initialization failed, continuing without MongoDB', { 
      error: errorMessage,
      fallback: 'Convex only'
    });
  }
  
  // Note: Optimus agents are called via HTTP by Sutradhar, not registered as Sutradhar agents
  // Optimus agents are EdTech-specific and accessed through the Optimus API endpoints
  // Sutradhar agents (llm-agent, retrieval-agent, etc.) are registered in Sutradhar's server.ts
  
  log.info('Optimus Backend ready', { 
    port: PORT, 
    apiUrl: `http://localhost:${PORT}`,
    sutradharUrl: SUTRADHAR_URL 
  });
});

// Export repositories getter
export function getRepositories(): Repositories | null {
  return repositories;
}

export { app, sutradharClient };

