import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Input } from '../components/ui';
import { TOOLS } from '../data';

export function ToolsPage() {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return TOOLS;
    return TOOLS.filter(
      (tool) =>
        tool.name.includes(term) ||
        tool.group.includes(term) ||
        tool.summary.toLowerCase().includes(term),
    );
  }, [query]);

  return (
    <>
      <header className="flex items-center justify-between border-b border-line px-8 py-4">
        <h1 className="text-lg font-semibold">Tools</h1>
        <span className="text-xs text-muted">
          {rows.length} of {TOOLS.length} shown
        </span>
      </header>
      <div className="max-w-5xl px-8 py-6">
        <div className="relative mb-4 max-w-sm">
          <Search
            className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted"
            aria-hidden="true"
          />
          <Input
            className="pl-8"
            placeholder="Search tools, groups or summaries"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search tools"
          />
        </div>
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full min-w-120 text-sm">
            <thead>
              <tr className="text-left text-xs text-muted uppercase">
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Group</th>
                <th className="px-4 py-2 font-medium">Summary</th>
                <th className="px-4 py-2 font-medium">Availability</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tool) => (
                <tr key={tool.name} className="border-t border-line hover:bg-bg">
                  <td className="px-4 py-2 font-mono text-xs">{tool.name}</td>
                  <td className="px-4 py-2">
                    <Badge>{tool.group}</Badge>
                  </td>
                  <td className="px-4 py-2 text-muted">{tool.summary}</td>
                  <td className="px-4 py-2">
                    <Badge tone={tool.availability === 'free' ? 'ok' : 'warn'}>
                      {tool.availability}
                    </Badge>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-muted" colSpan={4}>
                    No tools match this search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
