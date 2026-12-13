import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { StationAggregate } from "./types.js";

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS station_metrics (
    name TEXT PRIMARY KEY,
    min_tenths INTEGER NOT NULL,
    max_tenths INTEGER NOT NULL,
    sum_tenths INTEGER NOT NULL,
    count INTEGER NOT NULL,
    last_lat_tenths INTEGER NOT NULL,
    last_lon_tenths INTEGER NOT NULL,
    last_heading_tenths INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  );
`;

const SELECT_ALL_SQL = `
  SELECT
    name,
    min_tenths AS minTenths,
    max_tenths AS maxTenths,
    sum_tenths AS sumTenths,
    count,
    last_lat_tenths AS lastLatTenths,
    last_lon_tenths AS lastLonTenths,
    last_heading_tenths AS lastHeadingTenths
  FROM station_metrics;
`;

const UPSERT_SQL = `
  INSERT INTO station_metrics (
    name,
    min_tenths,
    max_tenths,
    sum_tenths,
    count,
    last_lat_tenths,
    last_lon_tenths,
    last_heading_tenths,
    updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(name) DO UPDATE SET
    min_tenths = excluded.min_tenths,
    max_tenths = excluded.max_tenths,
    sum_tenths = excluded.sum_tenths,
    count = excluded.count,
    last_lat_tenths = excluded.last_lat_tenths,
    last_lon_tenths = excluded.last_lon_tenths,
    last_heading_tenths = excluded.last_heading_tenths,
    updated_at = excluded.updated_at;
`;

export class MetricsDatabase {
  private readonly db: DatabaseSync;
  private readonly selectAllStmt: StatementSync;
  private readonly upsertStmt: StatementSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      mkdirSync(dirname(dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(dbPath, { timeout: 5000 });
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    this.db.exec(CREATE_TABLE_SQL);

    this.selectAllStmt = this.db.prepare(SELECT_ALL_SQL);
    this.upsertStmt = this.db.prepare(UPSERT_SQL);
  }

  loadAll(): StationAggregate[] {
    return this.selectAllStmt.all().map((row) => ({ ...row })) as unknown as StationAggregate[];
  }

  upsertBatch(stations: StationAggregate[]): void {
    if (stations.length === 0) return;

    const updatedAt = new Date().toISOString();
    this.db.exec("BEGIN IMMEDIATE;");

    try {
      for (const station of stations) {
        this.upsertStmt.run(
          station.name,
          station.minTenths,
          station.maxTenths,
          station.sumTenths,
          station.count,
          station.lastLatTenths,
          station.lastLonTenths,
          station.lastHeadingTenths,
          updatedAt,
        );
      }
      this.db.exec("COMMIT;");
    } catch (error) {
      if (this.db.isTransaction) {
        this.db.exec("ROLLBACK;");
      }
      throw error;
    }
  }

  close(): void {
    if (this.db.isOpen) {
      this.db.close();
    }
  }
}
