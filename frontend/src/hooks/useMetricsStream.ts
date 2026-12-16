import { useEffect, useState } from "react";
import type { MetricsSnapshot } from "../types";

export function useMetricsStream(): MetricsSnapshot | null {
  const [snapshot, setSnapshot] = useState<MetricsSnapshot | null>(null);

  useEffect(() => {
    const eventSource = new EventSource("/api/stream");

    eventSource.onmessage = (event: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(event.data) as MetricsSnapshot;
        setSnapshot(parsed);
      } catch {
        // Ignore malformed SSE payload and wait for the next snapshot.
      }
    };

    return () => {
      eventSource.close();
    };
  }, []);

  return snapshot;
}
