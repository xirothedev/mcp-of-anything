import { KeyRound, Layers, LayoutDashboard, ShieldCheck, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from 'cn';

export type PageId = 'overview' | 'tools' | 'groups' | 'keys' | 'consent';

const NAV: Array<{ id: PageId; label: string; icon: LucideIcon }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'tools', label: 'Tools', icon: Wrench },
  { id: 'groups', label: 'Tool Groups', icon: Layers },
  { id: 'keys', label: 'API Keys', icon: KeyRound },
  { id: 'consent', label: 'Consent preview', icon: ShieldCheck },
];

interface SidebarProps {
  current: PageId;
  onNavigate: (page: PageId) => void;
}

export function Sidebar({ current, onNavigate }: SidebarProps) {
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-line bg-surface">
      <div className="flex items-center gap-2 px-4 py-4">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-accent text-xs font-bold text-white">
          m
        </span>
        <span className="text-sm font-semibold">mcp-of-anything</span>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 px-2">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            aria-current={current === id ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm',
              current === id
                ? 'bg-accent/10 font-medium text-accent'
                : 'text-muted hover:bg-bg hover:text-ink',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <div className="border-t border-line px-4 py-3 text-xs text-muted">
        <p className="font-medium text-ink">Xiro The Dev</p>
        <p>free tier - 12 / 100 MAU</p>
      </div>
    </aside>
  );
}
