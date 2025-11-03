import express, { Express, json } from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { handleWebhook } from './webhookHandler';
import { WebSocketServer } from './websocketServer';
import { driverStore } from './driverStore';

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(json());

// Create HTTP server first (needed for WebSocket server)
const server = createServer(app);

// Create WebSocket server
const wsServer = new WebSocketServer(server);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    subscriptions: wsServer.getSubscriptionCount(),
  });
});

// Webhook ingestion endpoint - POST only
app.post('/event', handleWebhook);

// Provide helpful message for GET requests to /event
app.get('/event', (req, res) => {
  res.status(405).json({ 
    error: 'Method Not Allowed',
    message: 'This endpoint only accepts POST requests. Use POST to send driver location webhooks.',
    method: 'POST',
    url: '/event',
    contentType: 'application/json'
  });
});

// Subscribe to driver location updates and broadcast to WebSocket subscribers
driverStore.on('location', (location) => {
  wsServer.broadcastLocation(location);
});

// Error handling
server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.syscall !== 'listen') {
    throw error;
  }

  switch (error.code) {
    case 'EADDRINUSE':
      console.error(`Port ${PORT} is already in use`);
      console.error(`Try using a different port: PORT=3001 npm start`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});

// Start server
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/event`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/subscribe`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`\nTo expose via Dev Tunnel, run:`);
  console.log(`   devtunnel host -p ${PORT} --allow-anonymous`);
  console.log(`\nPress Ctrl+C to stop the server\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\n\n SIGINT received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  server.close(() => {
    process.exit(1);
  });
});

