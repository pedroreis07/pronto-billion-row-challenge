import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { z } from "zod";

const envFileUrl = new URL("../.env", import.meta.url);
if (existsSync(envFileUrl)) {
  loadEnvFile(envFileUrl);
}

const envSchema = z.object({
  ZMQ_URL: z.string().min(1).default("tcp://18.144.43.147:5555"),
  PORT: z.coerce.number().pipe(z.int().min(1).max(65535)).default(3001),
  DB_PATH: z.string().min(1).default("./data/metrics.db"),
});

export const config = envSchema.parse(process.env);
export type Config = z.infer<typeof envSchema>;

export const tuning = {
  flushIntervalMs: 1000,
  sseIntervalMs: 500,
  yieldBatchSize: 1000,
  maxInvalidSampleLogs: 5,
  defaultTopLimit: 10,
  maxTopLimit: 100,
} as const;
