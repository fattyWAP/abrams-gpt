import { COLOR_PALETTE } from '../lib/colors';

interface ColorPickerProps {
  value?: string;
  onSelect: (color?: string) => void;
  /** When true, show a "Clear" option to remove color. */
  allowClear?: boolean;
}

export default function ColorPicker({ value, onSelect, allowClear = true }: ColorPickerProps) {
  return (
    <div className="flex flex-wrap gap-1.5 p-1.5">
      {allowClear && (
        <button
          type="button"
          onClick={() => onSelect(undefined)}
          className="h-6 w-6 rounded-full border-2 border-[var(--border-subtle)] bg-transparent hover:border-[var(--text-secondary)]"
          title="No color"
          aria-label="Clear color"
        />
      )}
      {COLOR_PALETTE.map(({ id, hex }) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(hex)}
          className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110"
          style={{
            backgroundColor: hex,
            borderColor: value === hex ? 'var(--accent)' : 'transparent',
          }}
          title={id}
          aria-label={`Color ${id}`}
        />
      ))}
    </div>
  );
}
