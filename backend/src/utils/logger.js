// ============================================
// STRUCTURED LOGGER
// ============================================
// WHY NOT console.log?
// console.log works but lacks structure. In production, you need:
// - Timestamps (when did this happen?)
// - Log levels (is this info, warning, or error?)
// - Context (which module/function produced this?)
//
// PRODUCTION UPGRADE: Replace this with Winston or Pino
// for file rotation, JSON format, and log aggregation.

const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3,
};

const CURRENT_LEVEL = process.env.NODE_ENV === 'production' 
  ? LOG_LEVELS.INFO 
  : LOG_LEVELS.DEBUG;

function formatMessage(level, context, message, data) {
  const timestamp = new Date().toISOString();
  const dataStr = data ? ` | ${JSON.stringify(data)}` : '';
  return `[${timestamp}] [${level}] [${context}] ${message}${dataStr}`;
}

const logger = {
  error: (context, message, data) => {
    if (CURRENT_LEVEL >= LOG_LEVELS.ERROR) {
      console.error(formatMessage('ERROR', context, message, data));
    }
  },
  warn: (context, message, data) => {
    if (CURRENT_LEVEL >= LOG_LEVELS.WARN) {
      console.warn(formatMessage('WARN', context, message, data));
    }
  },
  info: (context, message, data) => {
    if (CURRENT_LEVEL >= LOG_LEVELS.INFO) {
      console.log(formatMessage('INFO', context, message, data));
    }
  },
  debug: (context, message, data) => {
    if (CURRENT_LEVEL >= LOG_LEVELS.DEBUG) {
      console.log(formatMessage('DEBUG', context, message, data));
    }
  },
};

module.exports = logger;
