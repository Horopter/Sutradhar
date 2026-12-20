/**
 * MongoDB Backup Helper - Common patterns for Convex-first, MongoDB-backup operations
 * Reduces code duplication across agents
 */

import { log } from '../log';
import { getErrorMessage } from './error-handler';

/**
 * Sync data from Convex to MongoDB (backup on read)
 */
export async function syncToMongoDB<T>(
  convexData: T | null,
  checkExists: () => Promise<boolean>,
  createBackup: () => Promise<void>,
  context?: { userId?: string; [key: string]: unknown }
): Promise<void> {
  if (!convexData) return;
  
  try {
    const exists = await checkExists();
    if (!exists) {
      await createBackup();
    }
  } catch (mongoError: unknown) {
    log.warn('MongoDB backup sync failed', { 
      error: getErrorMessage(mongoError), 
      ...context 
    });
  }
}

/**
 * Write to both Convex and MongoDB (backup on write)
 */
export async function writeWithBackup<T>(
  convexWrite: () => Promise<T>,
  mongoWrite: () => Promise<void>,
  context?: { userId?: string; [key: string]: unknown }
): Promise<T> {
  try {
    const result = await convexWrite();
    
    // Backup to MongoDB if available
    try {
      await mongoWrite();
    } catch (mongoError: unknown) {
      log.warn('MongoDB backup failed', { 
        error: getErrorMessage(mongoError), 
        ...context 
      });
    }
    
    return result;
  } catch (convexError: unknown) {
    // Convex failed, try MongoDB as backup
    try {
      await mongoWrite();
      log.info('Data written to MongoDB backup', context);
      throw convexError; // Re-throw original error
    } catch (mongoError: unknown) {
      log.warn('MongoDB backup also failed', { 
        error: getErrorMessage(mongoError), 
        ...context 
      });
      throw convexError; // Re-throw original error
    }
  }
}

/**
 * Read from Convex with MongoDB fallback
 */
export async function readWithFallback<T>(
  convexRead: () => Promise<T | null>,
  mongoRead: () => Promise<T | null>,
  context?: { userId?: string; [key: string]: unknown }
): Promise<T | null> {
  try {
    const convexData = await convexRead();
    return convexData;
  } catch (convexError: unknown) {
    // Convex failed, try MongoDB as backup
    try {
      const mongoData = await mongoRead();
      if (mongoData) {
        log.info('Data read from MongoDB backup', context);
        return mongoData;
      }
    } catch (mongoError: unknown) {
      log.warn('MongoDB backup also failed', { 
        error: getErrorMessage(mongoError), 
        ...context 
      });
    }
    return null;
  }
}

