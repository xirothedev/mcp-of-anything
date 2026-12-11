import { useState } from 'react';
import { Sidebar, type PageId } from './components/sidebar';
import { ConsentPage } from './pages/consent';
import { GroupsPage } from './pages/groups';
import { KeysPage } from './pages/keys';
import { OverviewPage } from './pages/overview';
import { ToolsPage } from './pages/tools';

const PAGES: Record<PageId, () => React.JSX.Element> = {
  overview: OverviewPage,
  tools: ToolsPage,
  groups: GroupsPage,
  keys: KeysPage,
  consent: ConsentPage,
};

export function App() {
  const [page, setPage] = useState<PageId>('overview');
  const Current = PAGES[page];
  return (
    <div className="flex h-screen">
      <Sidebar current={page} onNavigate={setPage} />
      <main className="flex-1 overflow-y-auto">
        <Current />
      </main>
    </div>
  );
}
