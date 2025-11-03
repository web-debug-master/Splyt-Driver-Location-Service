/**
 * Simple test client for WebSocket subscriptions
 * Usage: npm run dev -> node dist/test-client.js <driver_id> <since_timestamp>
 */

import WebSocket from 'ws';

const driverId = process.argv[2] || 'driver_123';
const since = process.argv[3] || new Date(Date.now() - 60000).toISOString(); // Default: 1 minute ago

const wsUrl = `ws://localhost:3000/subscribe?driver_id=${encodeURIComponent(driverId)}&since=${encodeURIComponent(since)}`;

console.log(`Connecting to: ${wsUrl}`);
console.log(`Subscribing to driver: ${driverId}`);
console.log(`Since: ${since}\n`);

const ws = new WebSocket(wsUrl);

ws.on('open', () => {
  console.log('Connected to WebSocket server\n');
});

ws.on('message', (data: Buffer) => {
  try {
    const message = JSON.parse(data.toString());
    
    if (message.type === 'location') {
      const loc = message.data;
      console.log(`Location update:`);
      console.log(`   Driver: ${loc.driver_id}`);
      console.log(`   Coordinates: (${loc.latitude}, ${loc.longitude})`);
      console.log(`   Timestamp: ${loc.timestamp}`);
      console.log(`   Received at: ${new Date(loc.received_at).toISOString()}\n`);
    } else if (message.type === 'error') {
      console.error(`Error: ${message.error}\n`);
    }
  } catch (error) {
    console.error('Failed to parse message:', error);
  }
});

ws.on('error', (error) => {
  console.error('WebSocket error:', error.message);
});

ws.on('close', (code, reason) => {
  console.log(`\nConnection closed (code: ${code}, reason: ${reason.toString()})`);
  process.exit(0);
});

// Keep process alive
process.on('SIGINT', () => {
  console.log('\n\nShutting down...');
  ws.close();
  process.exit(0);
});

