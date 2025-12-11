export const config = {
  port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3001,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  env: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'info',
} as const;
