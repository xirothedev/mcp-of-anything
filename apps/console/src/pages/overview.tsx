import { Badge, Card } from '../components/ui';
import { ACTIVITY, METRICS } from '../data';

export function OverviewPage() {
  return (
    <>
      <header className="flex items-center justify-between border-b border-line px-8 py-4">
        <h1 className="text-lg font-semibold">Overview</h1>
        <Badge tone="ok">All systems normal</Badge>
      </header>
      <div className="grid max-w-5xl gap-4 px-8 py-6 sm:grid-cols-2 lg:grid-cols-4">
        {METRICS.map((metric) => (
          <Card key={metric.label} className="p-4">
            <p className="text-xs text-muted">{metric.label}</p>
            <p className="mt-1 text-2xl font-semibold">{metric.value}</p>
            <p className="mt-1 text-xs text-muted">{metric.hint}</p>
          </Card>
        ))}
      </div>
      <div className="max-w-5xl px-8 pb-10">
        <Card>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-medium">Recent activity</h2>
            <span className="text-xs text-muted">last 24 hours</span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted uppercase">
                <th className="px-4 py-2 font-medium">Tool</th>
                <th className="px-4 py-2 font-medium">Key</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Latency</th>
                <th className="px-4 py-2 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {ACTIVITY.map((row) => (
                <tr key={row.tool + row.when} className="border-t border-line hover:bg-bg">
                  <td className="px-4 py-2 font-mono text-xs">{row.tool}</td>
                  <td className="px-4 py-2">{row.key}</td>
                  <td className="px-4 py-2">
                    <Badge tone={row.status === 'ok' ? 'ok' : 'warn'}>{row.status}</Badge>
                  </td>
                  <td className="px-4 py-2 text-muted">{row.ms}</td>
                  <td className="px-4 py-2 text-muted">{row.when}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
