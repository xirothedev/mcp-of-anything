import { Plus } from 'lucide-react';
import { Badge, Button } from '../components/ui';
import { KEYS } from '../data';

export function KeysPage() {
  return (
    <>
      <header className="flex items-center justify-between border-b border-line px-8 py-4">
        <h1 className="text-lg font-semibold">API Keys</h1>
        <Button variant="primary">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create API key
        </Button>
      </header>
      <div className="max-w-5xl px-8 py-6">
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full min-w-120 text-sm">
            <thead>
              <tr className="text-left text-xs text-muted uppercase">
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Key</th>
                <th className="px-4 py-2 font-medium">Tier</th>
                <th className="px-4 py-2 font-medium">Created</th>
                <th className="px-4 py-2 font-medium">Last used</th>
                <th className="px-4 py-2 font-medium">Requests</th>
              </tr>
            </thead>
            <tbody>
              {KEYS.map((key) => (
                <tr key={key.id} className="border-t border-line hover:bg-bg">
                  <td className="px-4 py-2 font-medium">{key.name}</td>
                  <td className="px-4 py-2 font-mono text-xs text-muted">{key.prefix}...</td>
                  <td className="px-4 py-2">
                    <Badge tone={key.tier === 'pro' ? 'accent' : 'neutral'}>{key.tier}</Badge>
                  </td>
                  <td className="px-4 py-2 text-muted">{key.created}</td>
                  <td className="px-4 py-2 text-muted">{key.lastUsed}</td>
                  <td className="px-4 py-2 text-muted">{key.requests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          Keys are shown once at creation and stored hashed. Revoke a key to cut off its clients
          immediately.
        </p>
      </div>
    </>
  );
}
