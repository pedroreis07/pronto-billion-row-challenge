import type { MetricsSnapshot, StationAggregate, TelemetryReading } from "./types.js";

export class MetricsAggregator {
  loadInitial(_initialStations: StationAggregate[]): void {
    throw new Error("Not implemented");
  }

  ingest(_reading: TelemetryReading | null): void {
    throw new Error("Not implemented");
  }

  consumeDirty(): StationAggregate[] {
    throw new Error("Not implemented");
  }

  restoreDirty(_stations: StationAggregate[]): void {
    throw new Error("Not implemented");
  }

  getTopByMax(_limit = 10): MetricsSnapshot {
    throw new Error("Not implemented");
  }
}
