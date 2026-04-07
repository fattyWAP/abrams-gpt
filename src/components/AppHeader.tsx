import { Link, useLocation } from 'react-router-dom';

export default function AppHeader() {
  const location = useLocation();
  const path = location.pathname;
  const isStickyDashboard = path.startsWith('/dashboard/sticky-notes');
  const isNotesDashboard = path.startsWith('/dashboard') && !isStickyDashboard;
  const isChat = path === '/';
  const isPrompts = path === '/prompts' || path.startsWith('/prompts/');
  const isMindMap = path === '/mind-map' || path.startsWith('/mind-map/');
  const isInteractive = path === '/interactive' || path.startsWith('/interactive/');
  const isProjects = path === '/projects' || path.startsWith('/projects/');

  return (
    <div className="flex items-center gap-4">
      <h1 className="text-lg font-semibold text-[var(--text-primary)] shrink-0">Abram&apos;s GPT</h1>
      <nav className="flex items-center gap-1" aria-label="Main">
        <Link
          to="/"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isChat
              ? 'bg-white/[0.08] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
          }`}
        >
          Chat
        </Link>
        <Link
          to="/prompts"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isPrompts
              ? 'bg-white/[0.08] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
          }`}
        >
          Prompts
        </Link>
        <Link
          to="/mind-map"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isMindMap
              ? 'bg-white/[0.08] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
          }`}
        >
          Mind Map
        </Link>
        <Link
          to="/interactive"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isInteractive
              ? 'bg-white/[0.08] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
          }`}
        >
          Interactive
        </Link>
        <Link
          to="/projects"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isProjects
              ? 'bg-white/[0.08] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
          }`}
        >
          Projects
        </Link>
        <Link
          to="/dashboard"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isNotesDashboard
              ? 'bg-white/[0.08] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
          }`}
        >
          Notes
        </Link>
        <Link
          to="/dashboard/sticky-notes"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isStickyDashboard
              ? 'bg-white/[0.08] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
          }`}
        >
          Sticky notes
        </Link>
      </nav>
    </div>
  );
}
