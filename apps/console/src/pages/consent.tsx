import { Badge, Button, Card } from '../components/ui';

const SCOPES = [
  'mcp:read - search, describe and run read tools',
  'mcp:write - run tools with side effects',
];

export function ConsentPage() {
  return (
    <div className="grid min-h-[70vh] place-items-center px-8 py-10">
      <Card className="w-full max-w-md p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-accent/10 text-sm font-bold text-accent">
            C
          </span>
          <div>
            <p className="text-sm font-medium">Claude</p>
            <p className="text-xs text-muted">wants to connect to mcp-of-anything</p>
          </div>
        </div>
        <p className="text-sm">
          Allow <strong>Claude</strong> to act on your behalf? Access is sent to{' '}
          <strong>localhost</strong>.
        </p>
        <ul className="mt-3 space-y-1 rounded-md border border-line bg-bg p-3 text-xs">
          {SCOPES.map((scope) => (
            <li key={scope}>
              <Badge tone="accent">scope</Badge> {scope}
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-md bg-warn/10 p-2 text-xs text-warn">
          This sends access to an app on your computer. Continue only if you just started signing in
          from it.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button>Deny</Button>
          <Button variant="primary">Allow</Button>
        </div>
        <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
          Signed in as lethanhtrung.trungle@gmail.com
        </p>
      </Card>
    </div>
  );
}
