export interface WebhookEvent {
  event: {
    name: string;
    time: string;
  };
  data: {
    driver_id: string;
    latitude: number;
    longitude: number;
    timestamp: string;
  };
}

export interface DriverLocation {
  driver_id: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  received_at: number; // Unix timestamp in milliseconds
}

export interface SubscriptionMessage {
  type: 'location' | 'error';
  data?: DriverLocation;
  error?: string;
}

