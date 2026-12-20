/**
 * Convex Client - For Optimus to access Convex database
 * Uses HTTP client to communicate with Convex
 */

import fetch from 'node-fetch';
import { withTimeout, TIMEOUT_CONFIG } from './utils/timeout-config';
import { log } from './log';

export class ConvexClient {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || process.env.CONVEX_URL || 'http://localhost:3210';
  }

  async queries(functionName: string, args: Record<string, unknown> = {}): Promise<unknown> {
    try {
      const fetchPromise = fetch(`${this.baseUrl}/api/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: functionName,
          args,
          format: 'json'
        }),
      });

      const response = await withTimeout(
        fetchPromise,
        TIMEOUT_CONFIG.CONVEX_QUERY,
        `Convex query: ${functionName}`
      );

      if (!response.ok) {
        log.warn('Convex query failed', { functionName, status: response.status });
        return null;
      }

      return await response.json();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('timed out')) {
        log.error('Convex query timeout', { functionName, timeout: TIMEOUT_CONFIG.CONVEX_QUERY });
      } else {
        log.warn('Convex query error', { functionName, error: errorMessage });
      }
      return null;
    }
  }

  async mutations(functionName: string, args: Record<string, unknown> = {}): Promise<unknown> {
    try {
      const fetchPromise = fetch(`${this.baseUrl}/api/mutation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: functionName,
          args,
          format: 'json'
        }),
      });

      const response = await withTimeout(
        fetchPromise,
        TIMEOUT_CONFIG.CONVEX_MUTATION,
        `Convex mutation: ${functionName}`
      );

      if (!response.ok) {
        log.warn('Convex mutation failed', { functionName, status: response.status });
        return null;
      }

      return await response.json();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('timed out')) {
        log.error('Convex mutation timeout', { functionName, timeout: TIMEOUT_CONFIG.CONVEX_MUTATION });
      } else {
        log.warn('Convex mutation error', { functionName, error: errorMessage });
      }
      return null;
    }
  }
}

// Singleton instance
export const Convex = new ConvexClient();

