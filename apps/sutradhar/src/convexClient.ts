/**
 * Convex Client - For Sutradhar to access Convex database
 */

import fetch from "node-fetch";
import { env } from "./env";
import { getAgent } from "./core/http/client-pool";

const BASE = env.CONVEX_URL;

// Throw clear error at startup if CONVEX_URL is missing
if (!BASE) {
  // Log error at startup (using console for critical startup errors)
  // This is acceptable as it's a startup configuration issue
  process.stderr.write("ERROR: CONVEX_URL not set. Convex operations will be skipped.\n");
  process.stderr.write("   Set CONVEX_URL in .env (e.g., http://127.0.0.1:3210) and ensure Convex dev server is running.\n");
}

// Use connection pooling for Convex requests
const getFetchOptions = () => ({
  agent: getAgent(BASE || 'http://localhost'),
  headers: { "Content-Type": "application/json" },
});

// Helper to add timeout to fetch
async function fetchWithTimeout(url: string, options: any, timeoutMs: number = 5000): Promise<any> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Convex request timeout after ${timeoutMs}ms`);
    }
    throw error;
  }
}

async function convexQuery(path: string, args: any = {}) {
  if (!BASE) return { ok: false, skipped: true };

  try {
    const res = await fetchWithTimeout(`${BASE}/api/query`, {
      method: "POST",
      ...getFetchOptions(),
      body: JSON.stringify({ path, args, format: "json" })
    }, 5000); // 5 second timeout

    if (!res.ok) throw new Error(`Convex query ${path} ${res.status}`);
    return res.json();
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    // Log but don't throw - return skipped result
    console.warn(`Convex query ${path} failed: ${errorMessage}`);
    return { ok: false, skipped: true, error: errorMessage };
  }
}

async function convexMutation(path: string, args: any = {}) {
  if (!BASE) return { ok: false, skipped: true };

  try {
    const res = await fetchWithTimeout(`${BASE}/api/mutation`, {
      method: "POST",
      ...getFetchOptions(),
      body: JSON.stringify({ path, args, format: "json" })
    }, 5000); // 5 second timeout

    if (!res.ok) throw new Error(`Convex mutation ${path} ${res.status}`);
    return res.json();
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    // Log but don't throw - return skipped result
    console.warn(`Convex mutation ${path} failed: ${errorMessage}`);
    return { ok: false, skipped: true, error: errorMessage };
  }
}

/**
 * Batch multiple queries in parallel
 */
export async function convexBatchQueries(queries: Array<{ path: string; args?: any }>): Promise<any[]> {
  if (!BASE) return queries.map(() => ({ ok: false, skipped: true }));
  
  // Execute all queries in parallel
  return Promise.all(
    queries.map(({ path, args }) => convexQuery(path, args))
  );
}

export const Convex = {
  queries: convexQuery,
  mutations: convexMutation,
  batchQueries: convexBatchQueries,
  
  sessions: {
    start: (args: { channel: string; persona: string; userName: string }) => 
      convexMutation("sessions:start", args),
    end:   (args: { sessionId: string }) => 
      convexMutation("sessions:end", args),
    list:  () => 
      convexQuery("sessions:list", {})
  },

  messages: {
    append: (args: { sessionId: string; from: string; text: string; sourceRefs?: any[]; latencyMs?: number }) => 
      convexMutation("messages:append", args),
    bySession: (args: { sessionId: string }) => 
      convexQuery("messages:bySession", args)
  },

  actions: {
    log: (args: { sessionId: string; type: string; status: string; payload?: any; result?: any }) => 
      convexMutation("actions:log", args),
    listBySession: (args: { sessionId: string }) => 
      convexQuery("actions_list:listBySession", args)
  },

  escalations: {
    upsert: (args: { sessionId: string; reason: string; severity: string; agentmailThreadId: string; status?: string }) => 
      convexMutation("escalations:upsert", args)
  },

  logs: {
    append: (args: {
      sessionId: string;
      requestId?: string;
      level: string;
      message: string;
      timestamp: number;
      metadata?: any;
      service?: string;
      path?: string;
      method?: string;
      statusCode?: number;
      durationMs?: number;
      error?: any;
    }) => convexMutation("logs:append", args),
    bySession: (args: {
      sessionId: string;
      limit?: number;
      level?: string;
      startTime?: number;
      endTime?: number;
    }) => convexQuery("logs:bySession", args),
    recentSessions: (args: { limit?: number; userId?: string }) => 
      convexQuery("logs:recentSessions", args),
    search: (args: {
      query: string;
      level?: string;
      startTime?: number;
      endTime?: number;
      limit?: number;
    }) => convexQuery("logs:search", args),
    sessionStats: (args: { sessionId: string }) => 
      convexQuery("logs:sessionStats", args),
  }
};

