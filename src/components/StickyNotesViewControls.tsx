interface StickyNotesViewControlsProps {
  anchorsVisible: boolean;
  showAll: boolean;
  onAnchorsVisibleChange: (visible: boolean) => void;
  onShowAllChange: (show: boolean) => void;
}

export default function StickyNotesViewControls({
  anchorsVisible,
  showAll,
  onAnchorsVisibleChange,
  onShowAllChange,
}: StickyNotesViewControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sticky note display">
      <label
        className={`flex items-center gap-1.5 text-xs text-[var(--text-secondary)] ${showAll ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
        title={
          showAll
            ? 'Outlines stay on while all stickies are shown. Turn off “Show all stickies” to change this.'
            : undefined
        }
      >
        <input
          type="checkbox"
          className="rounded border-[var(--border-subtle)] bg-[var(--bg-base)]"
          checked={anchorsVisible}
          disabled={showAll}
          onChange={(e) => onAnchorsVisibleChange(e.target.checked)}
        />
        Anchor outlines
      </label>
      <button
        type="button"
        onClick={() => onShowAllChange(!showAll)}
        className={`rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
          showAll
            ? 'bg-[#3b82f6]/25 text-[#93c5fd]'
            : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
        }`}
        aria-pressed={showAll}
      >
        {showAll ? 'Hide all stickies' : 'Show all stickies'}
      </button>
    </div>
  );
}
