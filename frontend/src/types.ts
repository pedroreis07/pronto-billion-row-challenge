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
