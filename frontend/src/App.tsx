import { useMetricsStream } from "./hooks/useMetricsStream";

const countFormatter = new Intl.NumberFormat("en-US");

function formatTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleTimeString();
}

export function App() {
  const snapshot = useMetricsStream();

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Top 10 Telemetry Metrics
          </h1>
          <p className="text-sm text-slate-500">Ordered by maximum measurement descending</p>
        </div>

        {snapshot && (
          <span className="text-sm tabular-nums text-slate-500">
            Updated {formatTime(snapshot.updatedAt)}
          </span>
        )}
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Total Messages
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {snapshot ? countFormatter.format(snapshot.totalMessages) : "-"}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Unique Names</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {snapshot ? countFormatter.format(snapshot.uniqueNames) : "-"}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Invalid Messages
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {snapshot ? countFormatter.format(snapshot.invalidMessages) : "-"}
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-right">Min</th>
                <th className="px-4 py-3 text-right">Mean</th>
                <th className="px-4 py-3 text-right">Max</th>
                <th className="px-4 py-3 text-right">Count</th>
                <th className="px-4 py-3 text-right">Latitude</th>
                <th className="px-4 py-3 text-right">Longitude</th>
                <th className="px-4 py-3 text-right">Heading</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!snapshot ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Waiting for telemetry stream...
                  </td>
                </tr>
              ) : snapshot.top.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No stations recorded yet.
                  </td>
                </tr>
              ) : (
                snapshot.top.map((item, index) => (
                  <tr key={item.name} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 tabular-nums text-slate-400">{index + 1}</td>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                      {item.name}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                      {item.min.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                      {item.mean.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      {item.max.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                      {countFormatter.format(item.count)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {item.latitude.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {item.longitude.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {item.heading.toFixed(1)}°
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
