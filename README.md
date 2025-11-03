# Splyt Driver Location Service

A TypeScript/Node.js service that ingests driver location webhooks from Splyt and provides real-time subscriptions via WebSocket.

## Features

- Webhook ingestion endpoint (`/event`) for receiving driver location updates
- Real-time WebSocket subscriptions (`/subscribe`) for driver location updates
- Historical location replay based on `since` timestamp
- Support for multiple concurrent subscribers
- Fast response times (< 200ms) for webhook acknowledgment
- In-memory location store with automatic cleanup

## Prerequisites

- Node.js 18+ and npm
- Microsoft Dev Tunnels CLI (for exposing the service)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Build the TypeScript project:
```bash
npm run build
```

## Running the Service

### Development Mode (with auto-reload):
```bash
npm run dev
```

### Production Mode:
```bash
npm run build
npm start
```

The service will start on port 3000 by default (configurable via `PORT` environment variable).

## Setting Up Dev Tunnel

### 1. Install Microsoft Dev Tunnels

```powershell
winget install Microsoft.dev-tunnels
```

### 2. Login to Azure

```bash
devtunnel user login
```

### 3. Create and Expose Tunnel

```bash
devtunnel host -p 3000 --allow-anonymous
```

This will:
- Create a public tunnel
- Expose your local service on port 3000
- Generate a public URL like `https://<tunnel-id>.devtunnels.ms`

**Important:** Use the `--allow-anonymous` flag as required by Splyt.

### 4. Register with Splyt

Once your tunnel is running, register it with Splyt by sending a POST request to their registration endpoint with your public URL:

```bash
curl -X POST https://tech-task.tech-task.splytech.dev/api/eng/tunnel \
  -H "Content-Type: application/json" \
  -d '{"public_url": "https://<your-tunnel-id>.devtunnels.ms"}'
```

Splyt will then send driver location events to: `https://<your-tunnel-id>.devtunnels.ms/event`

## API Endpoints

### POST /event

Webhook endpoint for receiving driver location updates from Splyt.

**Request Body:**
```json
{
  "event": {
    "name": "driver_123",
    "time": "2024-01-01T12:00:00Z"
  },
  "data": {
    "driver_id": "driver_123",
    "latitude": 40.7128,
    "longitude": -74.0060,
    "timestamp": "2024-01-01T12:00:00Z"
  }
}
```

**Response:** 200 OK (with acknowledgment)
```json
{
    "success": true,
    "message": "Location received",
    "driver_id": "test_driver"
}
```

### WebSocket /subscribe

Real-time subscription endpoint for driver location updates.

**Connection URL:**
```
ws://localhost:3000/subscribe?driver_id=<DRIVER_ID>&since=<ISO_TIMESTAMP>
```

**Parameters:**
- `driver_id` (required): The ID of the driver to subscribe to
- `since` (required): ISO 8601 timestamp - only locations after this time will be sent

**Example:**
```javascript
const ws = new WebSocket('ws://localhost:3000/subscribe?driver_id=driver_123&since=2024-01-01T12:00:00Z');

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.type === 'location') {
    console.log('Location update:', message.data);
    // message.data contains: driver_id, latitude, longitude, timestamp, received_at
  } else if (message.type === 'error') {
    console.error('Error:', message.error);
  }
};
```

**Message Format:**
```json
{
  "type": "location",
  "data": {
    "driver_id": "driver_123",
    "latitude": 40.7128,
    "longitude": -74.0060,
    "timestamp": "2024-01-01T12:00:00Z",
    "received_at": 1704110400000
  }
}
```

### GET /health

Health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T12:00:00Z",
  "subscriptions": 5
}
```

## Testing

### Test Webhook Endpoint

```bash
curl -X POST http://localhost:3000/event \
  -H "Content-Type: application/json" \
  -d '{
    "event": {
      "name": "driver_123",
      "time": "2024-01-01T12:00:00Z"
    },
    "data": {
      "driver_id": "driver_123",
      "latitude": 40.7128,
      "longitude": -74.0060,
      "timestamp": "2024-01-01T12:00:00Z"
    }
  }'
```

### Test WebSocket Subscription

You can use a WebSocket client like `wscat`:

```bash
npm install -g wscat

wscat -c "ws://localhost:3000/subscribe?driver_id=driver_123&since=2024-01-01T12:00:00Z"
```

Or use the provided test client:

```bash
node dist/test-client.js driver_123 "2024-01-01T12:00:00Z"
```

## Architecture

### Components

1. **driverStore.ts**: In-memory store for driver locations with event emission
2. **webhookHandler.ts**: Handles incoming webhook requests and validates data
3. **websocketServer.ts**: Manages WebSocket connections and real-time subscriptions
4. **index.ts**: Main server setup and event coordination

### Data Flow

1. Splyt sends location webhook → `/event` endpoint
2. Webhook handler validates and stores location → `driverStore`
3. `driverStore` emits 'location' event
4. WebSocket server receives event and broadcasts to subscribed clients
5. Clients receive real-time location updates via WebSocket

### Performance Considerations

- Webhook responses are fast (< 200ms) to meet Splyt requirements
- In-memory store limits to 1000 locations per driver to prevent unbounded growth
- WebSocket connections are efficiently managed with per-driver filtering
- Historical data is sent immediately upon subscription connection

## Production Considerations

For production deployment, consider:

1. **Persistent Storage**: Replace in-memory store with Redis or PostgreSQL
2. **Authentication**: Add authentication for WebSocket subscriptions
3. **Rate Limiting**: Implement rate limiting on webhook endpoint
4. **Monitoring**: Add logging, metrics, and error tracking
5. **Scaling**: Use message queues (Redis Pub/Sub, RabbitMQ) for horizontal scaling
6. **SSL/TLS**: Ensure proper SSL/TLS for production tunnel

## Troubleshooting

### Dev Tunnel Issues

- Ensure you're logged in: `devtunnel user show`
- Check tunnel is running: `devtunnel list`
- Verify port is correct: `devtunnel host -p 3000 --allow-anonymous`

### WebSocket Connection Issues

- Verify WebSocket URL format (must include `driver_id` and `since` parameters)
- Check server logs for connection errors
- Ensure timestamp is valid ISO 8601 format

## License

ISC - Built as a test task by Jun Wei, Lee

