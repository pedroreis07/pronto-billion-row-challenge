export interface TelemetryReading {
  name: string;
  latTenths: number;
  lonTenths: number;
  headingTenths: number;
  measurementTenths: number;
}

export interface StationAggregate {
  name: string;
  minTenths: number;
  maxTenths: number;
  sumTenths: number;
  count: number;
  lastLatTenths: number;
  lastLonTenths: number;
  lastHeadingTenths: number;
}

export interface TopMetricItem {
  name: string;
  min: number;
  mean: number;
  max: number;
  count: number;
  latitude: number;
  longitude: number;
  heading: number;
}

export interface MetricsSnapshot {
  totalMessages: number;
  invalidMessages: number;
  uniqueNames: number;
  top: TopMetricItem[];
  updatedAt: string;
}
