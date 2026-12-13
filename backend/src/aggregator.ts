import type {
  MetricsSnapshot,
  StationAggregate,
  TelemetryReading,
  TopMetricItem,
} from "./types.js";

function compareStationsByMaxDesc(a: StationAggregate, b: StationAggregate): number {
  if (b.maxTenths !== a.maxTenths) {
    return b.maxTenths - a.maxTenths;
  }
  if (a.name < b.name) return -1;
  if (a.name > b.name) return 1;
  return 0;
}

function toTopMetricItem(station: StationAggregate): TopMetricItem {
  const mean = station.count > 0 ? Math.round(station.sumTenths / station.count) / 10 : 0;

  return {
    name: station.name,
    min: station.minTenths / 10,
    mean,
    max: station.maxTenths / 10,
    count: station.count,
    latitude: station.lastLatTenths / 10,
    longitude: station.lastLonTenths / 10,
    heading: station.lastHeadingTenths / 10,
  };
}

function insertTopStation(
  topStations: StationAggregate[],
  candidate: StationAggregate,
  limit: number,
): void {
  if (topStations.length === limit) {
    const lowestTop = topStations[limit - 1];
    if (lowestTop && compareStationsByMaxDesc(candidate, lowestTop) >= 0) {
      return;
    }
  }

  let insertIndex = topStations.length;
  for (let index = 0; index < topStations.length; index++) {
    const current = topStations[index];
    if (current && compareStationsByMaxDesc(candidate, current) < 0) {
      insertIndex = index;
      break;
    }
  }

  topStations.splice(insertIndex, 0, candidate);
  if (topStations.length > limit) {
    topStations.pop();
  }
}

export class MetricsAggregator {
  private readonly stations = new Map<string, StationAggregate>();
  private readonly dirtyNames = new Set<string>();
  private totalMessages = 0;
  private invalidMessages = 0;

  loadInitial(initialStations: StationAggregate[]): void {
    this.stations.clear();
    this.dirtyNames.clear();
    this.totalMessages = 0;
    this.invalidMessages = 0;

    for (const station of initialStations) {
      this.stations.set(station.name, { ...station });
      this.totalMessages += station.count;
    }
  }

  ingest(reading: TelemetryReading | null): void {
    this.totalMessages++;

    if (!reading) {
      this.invalidMessages++;
      return;
    }

    const existing = this.stations.get(reading.name);
    if (!existing) {
      this.stations.set(reading.name, {
        name: reading.name,
        minTenths: reading.measurementTenths,
        maxTenths: reading.measurementTenths,
        sumTenths: reading.measurementTenths,
        count: 1,
        lastLatTenths: reading.latTenths,
        lastLonTenths: reading.lonTenths,
        lastHeadingTenths: reading.headingTenths,
      });
      this.dirtyNames.add(reading.name);
      return;
    }

    if (reading.measurementTenths < existing.minTenths) {
      existing.minTenths = reading.measurementTenths;
    }
    if (reading.measurementTenths > existing.maxTenths) {
      existing.maxTenths = reading.measurementTenths;
    }
    existing.sumTenths += reading.measurementTenths;
    existing.count++;
    existing.lastLatTenths = reading.latTenths;
    existing.lastLonTenths = reading.lonTenths;
    existing.lastHeadingTenths = reading.headingTenths;

    this.dirtyNames.add(reading.name);
  }

  consumeDirty(): StationAggregate[] {
    if (this.dirtyNames.size === 0) return [];

    const dirtyStations: StationAggregate[] = [];
    for (const name of this.dirtyNames) {
      const station = this.stations.get(name);
      if (station) {
        dirtyStations.push({ ...station });
      }
    }

    this.dirtyNames.clear();
    return dirtyStations;
  }

  restoreDirty(stations: StationAggregate[]): void {
    for (const station of stations) {
      if (this.stations.has(station.name)) {
        this.dirtyNames.add(station.name);
      }
    }
  }

  getTopByMax(limit = 10): MetricsSnapshot {
    const topStations: StationAggregate[] = [];

    if (limit > 0) {
      for (const station of this.stations.values()) {
        insertTopStation(topStations, station, limit);
      }
    }

    return {
      totalMessages: this.totalMessages,
      invalidMessages: this.invalidMessages,
      uniqueNames: this.stations.size,
      top: topStations.map(toTopMetricItem),
      updatedAt: new Date().toISOString(),
    };
  }
}
