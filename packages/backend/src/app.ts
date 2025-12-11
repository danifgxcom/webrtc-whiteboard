import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import { config } from './config/index.js';

export function createApp(): Express {
  const app = express();

  // Middleware
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  // Health check endpoint
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      env: config.env,
    });
  });

  // API info endpoint
  app.get('/api/info', (_req: Request, res: Response) => {
    res.json({
      name: 'WebRTC Whiteboard Signaling Server',
      version: '1.0.0',
      description: 'Signaling server for WebRTC-based collaborative whiteboard',
    });
  });

  return app;
}
