/**
 * MongoDB Client - Production-ready with BCDR optimizations
 * 
 * Features:
 * - Connection pooling
 * - Replica set support
 * - Automatic reconnection
 * - Health monitoring
 * - Transaction support
 */

import { MongoClient, Db, MongoClientOptions, ReadPreference, WriteConcern } from 'mongodb';
import { log } from '../log';

export interface MongoDBConfig {
  uri: string;
  database: string;
  options?: MongoClientOptions;
  replicaSet?: {
    enabled: boolean;
    readPreference?: 'primary' | 'primaryPreferred' | 'secondary' | 'secondaryPreferred' | 'nearest';
    writeConcern?: {
      w?: number | 'majority';
      wtimeout?: number;
      j?: boolean;
    };
  };
}

class MongoDBClient {
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private config: MongoDBConfig;
  private isConnected = false;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 10;
  private reconnectInterval = 1000; // Start with 1 second
  private reconnectTimer?: NodeJS.Timeout;

  constructor(config: MongoDBConfig) {
    this.config = config;
  }

  /**
   * Connect to MongoDB with optimized settings
   */
  async connect(): Promise<Db> {
    if (this.isConnected && this.db) {
      return this.db;
    }

    try {
      const options: MongoClientOptions = {
        // Connection pool settings
        maxPoolSize: 50, // Maximum number of connections in the pool
        minPoolSize: 5, // Minimum number of connections
        maxIdleTimeMS: 30000, // Close connections after 30 seconds of inactivity
        
        // Timeout settings
        connectTimeoutMS: 10000, // 10 seconds
        socketTimeoutMS: 45000, // 45 seconds
        
        // Retry settings
        retryReads: true,
        retryWrites: true,
        
        // Read preference for replica sets
        readPreference: this.config.replicaSet?.enabled
          ? (this.config.replicaSet.readPreference || 'primaryPreferred')
          : ReadPreference.PRIMARY,
        
        // Write concern for data durability
        writeConcern: this.config.replicaSet?.enabled && this.config.replicaSet.writeConcern
          ? new WriteConcern(
              this.config.replicaSet.writeConcern.w || 'majority',
              this.config.replicaSet.writeConcern.wtimeout,
              this.config.replicaSet.writeConcern.j
            )
          : new WriteConcern('majority', 5000, true), // Wait for majority, 5s timeout, journaled
        
        // Compression
        compressors: ['zlib', 'snappy', 'zstd'],
        
        // Server selection
        serverSelectionTimeoutMS: 5000,
        
        // Heartbeat
        heartbeatFrequencyMS: 10000,
        
        ...this.config.options,
      };

      this.client = new MongoClient(this.config.uri, options);
      await this.client.connect();
      
      this.db = this.client.db(this.config.database);
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.reconnectInterval = 1000;

      // Set up event listeners for connection monitoring
      this.setupEventListeners();

      log.info('MongoDB connected', { database: this.config.database });
      return this.db;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('MongoDB connection failed', { error: errorMessage, database: this.config.database });
      this.isConnected = false;
      throw error;
    }
  }

  /**
   * Set up event listeners for connection monitoring
   */
  private setupEventListeners(): void {
    if (!this.client) return;

    this.client.on('connectionPoolCreated', () => {
      log.info('MongoDB connection pool created', { database: this.config.database });
    });

    this.client.on('connectionPoolClosed', () => {
      log.warn('MongoDB connection pool closed', { database: this.config.database });
      this.isConnected = false;
    });

    this.client.on('connectionCreated', () => {
      log.debug('MongoDB connection created', { database: this.config.database });
    });

    this.client.on('connectionClosed', () => {
      log.warn('MongoDB connection closed, attempting reconnect', { database: this.config.database });
      this.isConnected = false;
      this.attemptReconnect();
    });

    this.client.on('error', (error: Error) => {
      log.error('MongoDB error', { error: error.message, stack: error.stack, database: this.config.database });
      this.isConnected = false;
    });
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private async attemptReconnect(): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      log.error('Max reconnection attempts reached', { 
        attempts: this.reconnectAttempts,
        maxAttempts: this.maxReconnectAttempts,
        database: this.config.database
      });
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(this.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1), 30000);
    
    log.info('Attempting MongoDB reconnect', { 
      attempt: this.reconnectAttempts,
      maxAttempts: this.maxReconnectAttempts,
      delay,
      database: this.config.database
    });
    
    // Clear any existing reconnect timer
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = undefined;
      try {
        await this.connect();
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        log.error('MongoDB reconnection failed', { 
          error: errorMessage,
          attempt: this.reconnectAttempts,
          database: this.config.database
        });
      }
    }, delay);
  }

  /**
   * Get database instance
   */
  getDatabase(): Db {
    if (!this.db || !this.isConnected) {
      throw new Error('MongoDB not connected. Call connect() first.');
    }
    return this.db;
  }

  /**
   * Check connection health
   */
  async healthCheck(): Promise<{ healthy: boolean; latency?: number; error?: string }> {
    try {
      const start = Date.now();
      await this.db?.admin().ping();
      const latency = Date.now() - start;
      
      return {
        healthy: true,
        latency,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        healthy: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Close connection
   */
  async close(): Promise<void> {
    // Clear any pending reconnect timer
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    
    if (this.client) {
      await this.client.close();
      this.isConnected = false;
      this.db = null;
      this.client = null;
      log.info('MongoDB connection closed', { database: this.config.database });
    }
  }

  /**
   * Start a transaction
   */
  async startSession() {
    if (!this.client) {
      throw new Error('MongoDB not connected');
    }
    return this.client.startSession();
  }
}

// Singleton instance
let mongoClient: MongoDBClient | null = null;

/**
 * Get or create MongoDB client instance
 */
export function getMongoClient(): MongoDBClient {
  if (!mongoClient) {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
    const database = process.env.MONGODB_DATABASE || 'masterbolt';
    
    const config: MongoDBConfig = {
      uri,
      database,
      replicaSet: {
        enabled: process.env.MONGODB_REPLICA_SET === 'true',
        readPreference: (process.env.MONGODB_READ_PREFERENCE as any) || 'primaryPreferred',
        writeConcern: {
          w: (process.env.MONGODB_WRITE_CONCERN === 'majority' || !process.env.MONGODB_WRITE_CONCERN) ? 'majority' : parseInt(process.env.MONGODB_WRITE_CONCERN, 10),
          wtimeout: parseInt(process.env.MONGODB_WRITE_TIMEOUT || '5000', 10),
          j: process.env.MONGODB_JOURNALED !== 'false',
        },
      },
    };

    mongoClient = new MongoDBClient(config);
  }
  
  return mongoClient;
}

/**
 * Initialize MongoDB connection
 */
export async function initMongoDB(): Promise<Db> {
  const client = getMongoClient();
  return await client.connect();
}

export { MongoDBClient };

