import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import { Subscriber } from "zeromq";
import { MetricsAggregator } from "./aggregator.js";
import { config, tuning } from "./config.js";
import { MetricsDatabase } from "./db.js";
import { createHttpServer } from "./httpServer.js";
import { parseTelemetry } from "./parser.js";

async function main(): Promise<void> {
  const db = new MetricsDatabase(config.DB_PATH);
  const aggregator = new MetricsAggregator();

  const restoredStations = db.loadAll();
  aggregator.loadInitial(restoredStations);
  console.log(`Restored ${restoredStations.length} stations from SQLite.`);

  const httpServer = createHttpServer({
    port: config.PORT,
    getSnapshot: (limit) => aggregator.getTopByMax(limit),
  });

  const sock = new Subscriber({
    linger: 0,
    receiveHighWaterMark: 100_000,
  });

  let isShuttingDown = false;
  let flushTimer: NodeJS.Timeout | undefined;
  let sseTimer: NodeJS.Timeout | undefined;

  const flushMetrics = (): void => {
    const dirtyStations = aggregator.consumeDirty();
    if (dirtyStations.length === 0) return;

    try {
      db.upsertBatch(dirtyStations);
    } catch (error) {
      aggregator.restoreDirty(dirtyStations);
      console.error("Failed to flush batch to SQLite:", error);
    }
  };

  const shutdown = (signal: string): void => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`\nReceived ${signal}, shutting down gracefully...`);

    if (!sock.closed) {
      sock.close();
    }
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  try {
    await httpServer.start();
    console.log(`HTTP/SSE server listening on http://localhost:${config.PORT}`);

    flushTimer = setInterval(flushMetrics, tuning.flushIntervalMs);
    sseTimer = setInterval(() => {
      try {
        httpServer.broadcast();
      } catch (error) {
        console.error("Failed to broadcast SSE snapshot:", error);
      }
    }, tuning.sseIntervalMs);

    sock.connect(config.ZMQ_URL);
    sock.subscribe("");
    console.log(`Connected to ZMQ at ${config.ZMQ_URL}`);

    let messagesSinceYield = 0;
    let invalidSampleLogs = 0;

    try {
      for await (const messages of sock) {
        const frame = messages[0];
        if (!frame) continue;

        const reading = parseTelemetry(frame);
        if (!reading && invalidSampleLogs < tuning.maxInvalidSampleLogs) {
          invalidSampleLogs++;
          console.warn(`Ignored invalid message: ${JSON.stringify(frame.toString("utf8"))}`);
        }

        aggregator.ingest(reading);

        messagesSinceYield++;
        if (messagesSinceYield >= tuning.yieldBatchSize) {
          messagesSinceYield = 0;
          await yieldToEventLoop();
          if (isShuttingDown) break;
        }
      }
    } catch (error) {
      if (!isShuttingDown) {
        throw error;
      }
    }
  } finally {
    if (flushTimer) clearInterval(flushTimer);
    if (sseTimer) clearInterval(sseTimer);

    if (!sock.closed) {
      sock.close();
    }

    await httpServer.close();
    flushMetrics();
    db.close();
    console.log("Backend stopped.");
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exitCode = 1;
});
