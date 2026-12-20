/**
 * Jest Test Setup for Sutradhar
 * Runs before all tests
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.SUTRADHAR_PORT = '3999';
process.env.MOCK_LLM = process.env.MOCK_LLM || 'false';
process.env.OPENAI_API_KEY = process.env.OPENAI_API_KEY || 'test-key';
process.env.PERPLEXITY_API_KEY = process.env.PERPLEXITY_API_KEY || 'test-key';
process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || 'test-key';

// Increase timeout for integration tests
jest.setTimeout(60000);

// Global test utilities
global.console = {
  ...console,
  // Suppress console.log in tests unless DEBUG is set
  log: process.env.DEBUG ? console.log : jest.fn(),
  debug: process.env.DEBUG ? console.debug : jest.fn(),
  info: process.env.DEBUG ? console.info : jest.fn(),
  warn: console.warn,
  error: console.error,
};

