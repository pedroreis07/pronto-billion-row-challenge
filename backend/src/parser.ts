import type { TelemetryReading } from "./types.js";

export function parseTelemetry(_raw: Buffer): TelemetryReading | null {
  throw new Error("Not implemented");
}
