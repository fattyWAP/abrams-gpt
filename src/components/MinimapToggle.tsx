import { useStore } from '../store/state';

export default function MinimapToggle() {
  const { minimapOpen, toggleMinimap } = useStore();

  return (
    <button
      type="button"
      onClick={toggleMinimap}
      className={`rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
        minimapOpen
          ? 'bg-[#3b82f6]/25 text-[#93c5fd]'
          : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
      }`}
      aria-pressed={minimapOpen}
      aria-label={minimapOpen ? 'Close minimap' : 'Open minimap'}
      title={minimapOpen ? 'Close minimap' : 'Open minimap'}
    >
      {minimapOpen ? 'Hide map' : 'Map'}
    </button>
  );
}
