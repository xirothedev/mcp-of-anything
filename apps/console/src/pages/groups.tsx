import { useState } from 'react';
import { Badge, Switch } from '../components/ui';
import { GROUPS, type GroupRow } from '../data';

export function GroupsPage() {
  const [groups, setGroups] = useState<GroupRow[]>(GROUPS);
  const toggle = (id: string, enabled: boolean) =>
    setGroups((current) =>
      current.map((group) => (group.id === id ? { ...group, enabled } : group)),
    );

  return (
    <>
      <header className="flex items-center justify-between border-b border-line px-8 py-4">
        <h1 className="text-lg font-semibold">Tool Groups</h1>
        <span className="text-xs text-muted">
          {groups.filter((group) => group.enabled).length} enabled
        </span>
      </header>
      <div className="max-w-3xl px-8 py-6">
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {groups.map((group) => (
            <li key={group.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium">
                  {group.name}
                  {group.paid && <Badge tone="warn">paid</Badge>}
                </p>
                <p className="text-xs text-muted">{group.description}</p>
              </div>
              <Switch
                checked={group.enabled}
                onCheckedChange={(enabled) => toggle(group.id, enabled)}
                label={'Enable ' + group.name}
              />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Changes apply to new sessions. Disabled groups disappear from search and describe.
        </p>
      </div>
    </>
  );
}
