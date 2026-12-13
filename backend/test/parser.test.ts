import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseTelemetry } from "../src/parser.js";

describe("parseTelemetry", () => {
  it("parses valid telemetry frame into integer tenths", () => {
    const reading = parseTelemetry(Buffer.from("LPaNFh;36.5;-123.1;211.3;643.8;veVNv", "utf8"));

    assert.deepEqual(reading, {
      name: "LPaNFh",
      latTenths: 365,
      lonTenths: -1231,
      headingTenths: 2113,
      measurementTenths: 6438,
    });
  });

  it("strips trailing LF and CRLF characters", () => {
    const withLf = parseTelemetry(Buffer.from("Alpha;10.0;20.0;30.0;40.0;id1\n", "utf8"));
    const withCrlf = parseTelemetry(Buffer.from("Alpha;10.0;20.0;30.0;40.0;id1\r\n", "utf8"));

    const expected = {
      name: "Alpha",
      latTenths: 100,
      lonTenths: 200,
      headingTenths: 300,
      measurementTenths: 400,
    };

    assert.deepEqual(withLf, expected);
    assert.deepEqual(withCrlf, expected);
  });

  it("supports integers, plus signs, and normalizes negative zero", () => {
    const reading = parseTelemetry(Buffer.from("Zero;0;-0;+12;-0.0;id2", "utf8"));

    assert.deepEqual(reading, {
      name: "Zero",
      latTenths: 0,
      lonTenths: 0,
      headingTenths: 120,
      measurementTenths: 0,
    });
    assert.equal(Object.is(reading?.lonTenths, -0), false);
    assert.equal(Object.is(reading?.measurementTenths, -0), false);
  });

  it("returns null for malformed frames and invalid numeric formats", () => {
    const invalidFrames = [
      Buffer.from("", "utf8"),
      Buffer.from("\r\n", "utf8"),
      Buffer.from(";36.5;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;36.5;-123.1;211.3;643.8;", "utf8"),
      Buffer.from("LPaNFh;36.5;-123.1;211.3;643.8;veVNv;extra", "utf8"),
      Buffer.from("LPaNFh;;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;-;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;+;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;-.;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;.5;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;12.;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;1.25;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;1e2;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;   ;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;0x10;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;Infinity;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;999999999999999999.5;-123.1;211.3;643.8;veVNv", "utf8"),
      Buffer.from("LPaNFh;36.5;-123.1;211.3;abc;veVNv", "utf8"),
      Buffer.concat([Buffer.from("A;"), Buffer.from([0xb0]), Buffer.from(";0;0;0;id")]),
    ];

    for (const frame of invalidFrames) {
      assert.equal(parseTelemetry(frame), null);
    }
  });
});
