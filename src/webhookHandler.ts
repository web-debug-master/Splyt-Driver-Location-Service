import { Request, Response } from 'express';
import { WebhookEvent, DriverLocation } from './types';
import { driverStore } from './driverStore';

/**
 * Validate and process webhook events from Splyt
 */
export function handleWebhook(req: Request, res: Response): void {
  try {
    const body: WebhookEvent = req.body;

    // Validate required fields
    if (!body.event || !body.data) {
      res.status(400).json({ error: 'Invalid request: missing event or data' });
      return;
    }

    const { event, data } = body;

    if (!event.name || !event.time) {
      res.status(400).json({ error: 'Invalid request: missing event.name or event.time' });
      return;
    }

    if (!data.driver_id || 
        typeof data.latitude !== 'number' || 
        typeof data.longitude !== 'number' || 
        !data.timestamp) {
      res.status(400).json({ 
        error: 'Invalid request: missing or invalid data fields (driver_id, latitude, longitude, timestamp)' 
      });
      return;
    }

    // Create location record
    const location: DriverLocation = {
      driver_id: data.driver_id,
      latitude: data.latitude,
      longitude: data.longitude,
      timestamp: data.timestamp,
      received_at: Date.now(),
    };

    // Store the location
    driverStore.addLocation(location);

    // Respond quickly with 200 OK as required
    res.status(200).json({ 
      success: true, 
      message: 'Location received',
      driver_id: data.driver_id 
    });
  } catch (error) {
    console.error('Error processing webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

