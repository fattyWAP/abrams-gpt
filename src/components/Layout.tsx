import { Outlet } from 'react-router-dom';
import { useStore } from '../store/state';
import Sidebar from './Sidebar';
import AppHeader from './AppHeader';

export default function Layout() {
  const { sidebarOpen, toggleSidebar } = useStore();

  return (
    <div className="flex h-screen bg-[var(--bg-base)] text-[var(--text-primary)]">
      {/* Desktop: inline sidebar; Mobile: overlay that slides in */}
      <aside
        className={`fixed inset-y-0 left-0 z-20 flex w-[260px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-[transform,width] duration-200 ease-out md:relative md:inset-auto ${
          sidebarOpen ? 'translate-x-0 md:w-[260px]' : '-translate-x-full md:translate-x-0 md:w-0 md:overflow-hidden'
        }`}
      >
        <Sidebar />
      </aside>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-10 bg-black/60 backdrop-blur-sm md:hidden"
          aria-hidden
          onClick={toggleSidebar}
        />
      )}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-3">
          <AppHeader />
        </header>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
