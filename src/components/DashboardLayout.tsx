import { Outlet, useLocation } from 'react-router-dom';
import AppHeader from './AppHeader';
import NotesSidebar from './NotesSidebar';

export default function DashboardLayout() {
  const location = useLocation();
  const hideNotesSidebar = location.pathname.startsWith('/dashboard/sticky-notes');

  return (
    <div className="flex h-screen bg-[var(--bg-base)] text-[var(--text-primary)]">
      {!hideNotesSidebar && (
        <aside className="flex w-[260px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
          <NotesSidebar />
        </aside>
      )}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-3">
          <AppHeader />
        </header>
        <main className="min-h-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
