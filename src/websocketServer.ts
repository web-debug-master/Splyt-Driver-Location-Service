import { WebSocket, WebSocketServer as WSServer } from 'ws';
import { driverStore } from './driverStore';
import { SubscriptionMessage, DriverLocation } from './types';

interface Subscription {
  ws: WebSocket;
  driverId: string;
  since: string;
}

/**
 * WebSocket server for real-time driver location subscriptions
 */
export class WebSocketServer {
  private wss: WSServer;
  private subscriptions: Map<WebSocket, Subscription> = new Map();

  constructor(server: any) {
    this.wss = new WSServer({ server, path: '/subscribe' });

    this.wss.on('connection', (ws: WebSocket, req) => {
      this.handleConnection(ws, req);
    });

    console.log('WebSocket server initialized on /subscribe');
  }

  private handleConnection(ws: WebSocket, req: any): void {
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const driverId = url.searchParams.get('driver_id');
    const since = url.searchParams.get('since');

    // Validate required parameters
    if (!driverId || !since) {
      this.sendError(ws, 'Missing required parameters: driver_id and since (ISO 8601 timestamp)');
      ws.close();
      return;
    }

    // Validate timestamp format
    const sinceDate = new Date(since);
    if (isNaN(sinceDate.getTime())) {
      this.sendError(ws, 'Invalid since parameter: must be a valid ISO 8601 timestamp');
      ws.close();
      return;
    }

    // Store subscription
    this.subscriptions.set(ws, { ws, driverId, since });

    // Send historical locations since the specified timestamp
    const historicalLocations = driverStore.getLocationsSince(driverId, since);
    
    // Send historical data
    for (const location of historicalLocations) {
      this.sendLocation(ws, location);
    }

    console.log(`New subscription: driver_id=${driverId}, since=${since}, historical_locations=${historicalLocations.length}`);

    // Handle disconnection
    ws.on('close', () => {
      this.subscriptions.delete(ws);
    });

    // Handle errors
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      this.subscriptions.delete(ws);
    });
  }

  /**
   * Broadcast new location to all subscribers for that driver
   */
  public broadcastLocation(location: DriverLocation): void {
    for (const [ws, subscription] of this.subscriptions.entries()) {
      if (subscription.driverId === location.driver_id) {
        const locationTime = new Date(location.timestamp).getTime();
        const sinceTime = new Date(subscription.since).getTime();
        
        // Only send if location is after the 'since' timestamp
        if (locationTime >= sinceTime) {
          this.sendLocation(ws, location);
        }
      }
    }
  }

  private sendLocation(ws: WebSocket, location: DriverLocation): void {
    if (ws.readyState === WebSocket.OPEN) {
      this.sendMessage(ws, {
        type: 'location',
        data: location,
      });
    }
  }

  private sendError(ws: WebSocket, message: string): void {
    if (ws.readyState === WebSocket.OPEN) {
      this.sendMessage(ws, {
        type: 'error',
        error: message,
      });
    }
  }

  private sendMessage(ws: WebSocket, message: SubscriptionMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch (error) {
      console.error('Error sending WebSocket message:', error);
    }
  }

  /**
   * Get number of active subscriptions
   */
  public getSubscriptionCount(): number {
    return this.subscriptions.size;
  }
}

