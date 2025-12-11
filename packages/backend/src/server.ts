import { createServer } from 'http';
import { createApp } from './app.js';
import { SignalingService } from './services/signaling-service.js';
import { createAdminRoutes } from './routes/admin.js';
import { config } from './config/index.js';

const app = createApp();
const server = createServer(app);

// Initialize WebSocket signaling service
const signalingService = new SignalingService(server);

// Setup admin routes
createAdminRoutes(app, signalingService);

server.listen(config.port, () => {
  console.log(`🚀 Signaling server running on port ${config.port}`);
  console.log(`📝 Environment: ${config.env}`);
  console.log(`🔗 CORS origin: ${config.corsOrigin}`);
  console.log(`👨‍💼 Admin panel: http://localhost:${config.port}/admin`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
