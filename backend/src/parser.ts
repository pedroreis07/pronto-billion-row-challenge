import type { TelemetryReading } from "./types.js";

const CHAR = {
  SEPARATOR: ";".charCodeAt(0),
  MINUS: "-".charCodeAt(0),
  PLUS: "+".charCodeAt(0),
  DOT: ".".charCodeAt(0),
  ZERO: "0".charCodeAt(0),
  NINE: "9".charCodeAt(0),
  LF: "\n".charCodeAt(0),
  CR: "\r".charCodeAt(0),
} as const;

interface SeparatorPositions {
  name: number;
  latitude: number;
  longitude: number;
  headingDegrees: number;
  measurement: number;
}

function trimEndLine(buffer: Buffer): Buffer {
  let length = buffer.length;

  while (length > 0) {
    const lastChar = buffer[length - 1];
    if (lastChar !== CHAR.LF && lastChar !== CHAR.CR) {
      break;
    }
    length--;
  }

  return buffer.subarray(0, length);
}

function findSeparators(buffer: Buffer): SeparatorPositions | null {
  const name = buffer.indexOf(CHAR.SEPARATOR);
  if (name <= 0) return null;

  const latitude = buffer.indexOf(CHAR.SEPARATOR, name + 1);
  if (latitude === -1) return null;

  const longitude = buffer.indexOf(CHAR.SEPARATOR, latitude + 1);
  if (longitude === -1) return null;

  const headingDegrees = buffer.indexOf(CHAR.SEPARATOR, longitude + 1);
  if (headingDegrees === -1) return null;

  const measurement = buffer.indexOf(CHAR.SEPARATOR, headingDegrees + 1);
  if (measurement === -1) return null;

  const verificationIdStart = measurement + 1;
  if (
    verificationIdStart >= buffer.length ||
    buffer.indexOf(CHAR.SEPARATOR, verificationIdStart) !== -1
  ) {
    return null;
  }

  return { name, latitude, longitude, headingDegrees, measurement };
}

function toSafeTenths(value: number): number | null {
  if (!Number.isSafeInteger(value)) return null;
  return Object.is(value, -0) ? 0 : value;
}

function parseTenths(buffer: Buffer, start: number, end: number): number | null {
  if (start >= end) return null;

  const firstChar = buffer[start];
  let sign = 1;
  let position = start;

  if (firstChar === CHAR.MINUS) {
    sign = -1;
    position = start + 1;
  } else if (firstChar === CHAR.PLUS) {
    position = start + 1;
  }

  if (position >= end) return null;

  let integerPart = 0;
  let hasIntegerDigits = false;

  while (position < end) {
    const currentByte = buffer[position];
    if (currentByte === undefined) return null;

    if (currentByte < CHAR.ZERO || currentByte > CHAR.NINE) {
      break;
    }

    integerPart = integerPart * 10 + (currentByte - CHAR.ZERO);
    hasIntegerDigits = true;
    position++;
  }

  if (position === end) {
    return toSafeTenths(sign * integerPart * 10);
  }

  if (buffer[position] !== CHAR.DOT || !hasIntegerDigits || position + 2 !== end) {
    return null;
  }

  const decimalByte = buffer[position + 1];
  if (decimalByte === undefined || decimalByte < CHAR.ZERO || decimalByte > CHAR.NINE) {
    return null;
  }

  const tenths = sign * (integerPart * 10 + (decimalByte - CHAR.ZERO));
  return toSafeTenths(tenths);
}

export function parseTelemetry(raw: Buffer): TelemetryReading | null {
  const message = trimEndLine(raw);
  if (message.length === 0) return null;

  const separators = findSeparators(message);
  if (!separators) return null;

  const latTenths = parseTenths(message, separators.name + 1, separators.latitude);
  if (latTenths === null) return null;

  const lonTenths = parseTenths(message, separators.latitude + 1, separators.longitude);
  if (lonTenths === null) return null;

  const headingTenths = parseTenths(message, separators.longitude + 1, separators.headingDegrees);
  if (headingTenths === null) return null;

  const measurementTenths = parseTenths(
    message,
    separators.headingDegrees + 1,
    separators.measurement,
  );
  if (measurementTenths === null) return null;

  const name = message.toString("utf8", 0, separators.name);

  return {
    name,
    latTenths,
    lonTenths,
    headingTenths,
    measurementTenths,
  };
}
