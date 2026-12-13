import fastifyCors from "@fastify/cors";
import { fastifySSE, type SSEReplyInterface } from "@fastify/sse";
import Fastify from "fastify";
import { tuning } from "./config.js";
import type { MetricsSnapshot } from "./types.js";

export interface HttpServerOptions {
  port: number;
  getSnapshot: (limit?: number) => MetricsSnapshot;
}

export interface HttpServerController {
  start: () => Promise<void>;
  broadcast: () => void;
  close: () => Promise<void>;
}

export function createHttpServer(options: HttpServerOptions): HttpServerController {
  const app = Fastify({ logger: false });
  const sseClients = new Set<SSEReplyInterface>();
  const pendingBroadcasts = new WeakSet<SSEReplyInterface>();

  app.addHook("preClose", async () => {
    for (const client of sseClients) {
      client.close();
    }
    sseClients.clear();
  });

  const start = async (): Promise<void> => {
    await app.register(fastifyCors);
    await app.register(fastifySSE);

    app.get("/health", async () => ({
      status: "ok",
      uptimeSeconds: Math.floor(process.uptime()),
      sseClients: sseClients.size,
    }));

    app.get<{ Querystring: { limit: number } }>(
      "/api/top",
      {
        schema: {
          querystring: {
            type: "object",
            properties: {
              limit: {
                type: "integer",
                minimum: 1,
                maximum: tuning.maxTopLimit,
                default: tuning.defaultTopLimit,
              },
            },
          },
        },
      },
      async (request) => options.getSnapshot(request.query.limit),
    );

    app.get("/api/stream", { sse: "only" }, async (_request, reply) => {
      reply.sse.keepAlive();
      reply.sse.onClose(() => {
        sseClients.delete(reply.sse);
      });

      await reply.sse.send({
        retry: 2000,
        data: options.getSnapshot(tuning.defaultTopLimit),
      });

      if (reply.sse.isConnected) {
        sseClients.add(reply.sse);
      }
    });

    await app.listen({ port: options.port, host: "0.0.0.0" });
  };

  const broadcast = (): void => {
    if (sseClients.size === 0) return;

    const serializedSnapshot = JSON.stringify(options.getSnapshot(tuning.defaultTopLimit));

    for (const client of sseClients) {
      if (!client.isConnected) {
        sseClients.delete(client);
        continue;
      }

      if (pendingBroadcasts.has(client)) {
        continue;
      }

      pendingBroadcasts.add(client);
      void client
        .send(serializedSnapshot)
        .catch(() => {
          sseClients.delete(client);
        })
        .finally(() => {
          pendingBroadcasts.delete(client);
        });
    }
  };

  const close = async (): Promise<void> => {
    await app.close();
  };

  return { start, broadcast, close };
}
