import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MetricsAggregator } from "../src/aggregator.js";

describe("MetricsAggregator", () => {
  it("tracks valid/invalid counters and rounds mean to one decimal place", () => {
    const aggregator = new MetricsAggregator();

    aggregator.ingest({
      name: "Alpha",
      latTenths: 100,
      lonTenths: 200,
      headingTenths: 300,
      measurementTenths: 500,
    });
    aggregator.ingest({
      name: "Alpha",
      latTenths: 110,
      lonTenths: 210,
      headingTenths: 310,
      measurementTenths: 1000,
    });
    aggregator.ingest({
      name: "Alpha",
      latTenths: 120,
      lonTenths: 220,
      headingTenths: 320,
      measurementTenths: 1010,
    });
    aggregator.ingest(null);

    const snapshot = aggregator.getTopByMax(10);
    assert.equal(snapshot.totalMessages, 4);
    assert.equal(snapshot.invalidMessages, 1);
    assert.equal(snapshot.uniqueNames, 1);
    assert.deepEqual(snapshot.top, [
      {
        name: "Alpha",
        min: 50,
        mean: 83.7,
        max: 101,
        count: 3,
        latitude: 12,
        longitude: 22,
        heading: 32,
      },
    ]);
  });

  it("orders top stations by max descending with deterministic name tie-breaker", () => {
    const aggregator = new MetricsAggregator();

    aggregator.ingest({
      name: "Charlie",
      latTenths: 0,
      lonTenths: 0,
      headingTenths: 0,
      measurementTenths: 2000,
    });
    aggregator.ingest({
      name: "Alpha",
      latTenths: 0,
      lonTenths: 0,
      headingTenths: 0,
      measurementTenths: 2000,
    });
    aggregator.ingest({
      name: "Bravo",
      latTenths: 0,
      lonTenths: 0,
      headingTenths: 0,
      measurementTenths: 1500,
    });
    aggregator.ingest({
      name: "Delta",
      latTenths: 0,
      lonTenths: 0,
      headingTenths: 0,
      measurementTenths: 3000,
    });

    const snapshot = aggregator.getTopByMax(3);
    assert.deepEqual(
      snapshot.top.map((item) => item.name),
      ["Delta", "Alpha", "Charlie"],
    );
  });

  it("tracks dirty stations, restores on failure, and hydrates initial state cleanly", () => {
    const aggregator = new MetricsAggregator();

    aggregator.loadInitial([
      {
        name: "Restored",
        minTenths: 100,
        maxTenths: 200,
        sumTenths: 300,
        count: 2,
        lastLatTenths: 10,
        lastLonTenths: 20,
        lastHeadingTenths: 30,
      },
    ]);

    assert.equal(aggregator.consumeDirty().length, 0);
    assert.equal(aggregator.getTopByMax(10).totalMessages, 2);

    aggregator.ingest({
      name: "Restored",
      latTenths: 15,
      lonTenths: 25,
      headingTenths: 35,
      measurementTenths: 250,
    });

    const dirtyBatch = aggregator.consumeDirty();
    assert.equal(dirtyBatch.length, 1);
    assert.equal(aggregator.consumeDirty().length, 0);

    aggregator.restoreDirty(dirtyBatch);
    assert.equal(aggregator.consumeDirty().length, 1);
  });
});
