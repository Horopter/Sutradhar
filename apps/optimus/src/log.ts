/**
 * Structured Logging for Optimus
 * Provides consistent logging across all Optimus agents and services
 */

import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

const LOG_LEVEL = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug');
const LOG_FILE = process.env.LOG_FILE === 'true' || process.env.NODE_ENV === 'production';
const LOG_JSON = process.env.LOG_JSON === 'true';

// Log levels
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  verbose: 3,
  debug: 4,
};

const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'cyan',
  verbose: 'magenta',
  debug: 'blue',
};

winston.addColors(logColors);

// Log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// Console format (pretty for development)
const consoleFormat = winston.format.combine(
  winston.format.colorize({ colors: logColors }),
  winston.format.timestamp({ format: 'HH:mm:ss.SSS' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
    return `${timestamp} ${level}: ${message} ${metaStr}`;
  })
);

// File transport with daily rotation
const fileTransport = new DailyRotateFile({
  filename: 'logs/optimus-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '30d',
  format: logFormat,
  level: LOG_LEVEL,
});

// Error file transport
const errorFileTransport = new DailyRotateFile({
  filename: 'logs/optimus-error-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '30d',
  format: logFormat,
  level: 'error',
});

// Create Winston logger
const winstonLogger = winston.createLogger({
  levels: logLevels,
  level: LOG_LEVEL,
  format: logFormat,
  defaultMeta: {
    service: 'optimus-api',
    environment: process.env.NODE_ENV || 'development',
  },
  transports: [
    new winston.transports.Console({
      format: LOG_JSON ? logFormat : consoleFormat,
      level: LOG_LEVEL,
    }),
    ...(LOG_FILE ? [fileTransport, errorFileTransport] : []),
  ],
  exceptionHandlers: [
    new winston.transports.File({ filename: 'logs/optimus-exceptions.log' }),
  ],
  rejectionHandlers: [
    new winston.transports.File({ filename: 'logs/optimus-rejections.log' }),
  ],
});

// Structured logging interface
export interface LogContext {
  [key: string]: unknown;
  userId?: string;
  requestId?: string;
  sessionId?: string;
  agentId?: string;
  courseSlug?: string;
  lessonId?: string;
  error?: Error | string;
}

export const log = {
  info: (message: string, context?: LogContext) => {
    winstonLogger.info(message, context || {});
  },
  warn: (message: string, context?: LogContext) => {
    winstonLogger.warn(message, context || {});
  },
  error: (message: string, context?: LogContext) => {
    winstonLogger.error(message, context || {});
  },
  debug: (message: string, context?: LogContext) => {
    winstonLogger.debug(message, context || {});
  },
  verbose: (message: string, context?: LogContext) => {
    winstonLogger.verbose(message, context || {});
  },
};

export { winstonLogger as logger };

