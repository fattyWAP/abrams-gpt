import { useStore } from '../store/state';

/** Renders nothing when sidebar is open. When closed, shows a button that scrolls with content. */
export default function SidebarToggle() {
  const { sidebarOpen, toggleSidebar } = useStore();

  if (sidebarOpen) return null;

  return (
    <button
      type="button"
      onClick={toggleSidebar}
      className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
      aria-label="Open sidebar"
    >
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
      </svg>
      <span>Menu</span>
    </button>
  );
}
