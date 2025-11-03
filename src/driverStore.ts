import { EventEmitter } from 'events';
import { DriverLocation } from './types';

/**
 * In-memory store for driver locations
 * In production, this would be replaced with a proper database (e.g., Redis, PostgreSQL)
 */
class DriverStore extends EventEmitter {
  private locations: Map<string, DriverLocation[]> = new Map();
  private readonly MAX_LOCATIONS_PER_DRIVER = 1000; // Prevent unbounded memory growth

  /**
   * Store a driver location update
   */
  addLocation(location: DriverLocation): void {
    const driverId = location.driver_id;
    
    if (!this.locations.has(driverId)) {
      this.locations.set(driverId, []);
    }

    const driverLocations = this.locations.get(driverId)!;
    driverLocations.push(location);

    // Keep only the most recent locations
    if (driverLocations.length > this.MAX_LOCATIONS_PER_DRIVER) {
      driverLocations.shift();
    }

    // Sort by timestamp to maintain chronological order
    driverLocations.sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    // Emit event for new location (for real-time subscribers)
    this.emit('location', location);
  }

  /**
   * Get all locations for a driver since a specific timestamp
   */
  getLocationsSince(driverId: string, sinceTimestamp: string): DriverLocation[] {
    const driverLocations = this.locations.get(driverId) || [];
    const sinceTime = new Date(sinceTimestamp).getTime();

    return driverLocations.filter(location => {
      const locationTime = new Date(location.timestamp).getTime();
      return locationTime >= sinceTime;
    });
  }

  /**
   * Get the latest location for a driver
   */
  getLatestLocation(driverId: string): DriverLocation | null {
    const driverLocations = this.locations.get(driverId) || [];
    return driverLocations.length > 0 
      ? driverLocations[driverLocations.length - 1] 
      : null;
  }

  /**
   * Check if a driver exists in the store
   */
  hasDriver(driverId: string): boolean {
    return this.locations.has(driverId);
  }
}

export const driverStore = new DriverStore();

