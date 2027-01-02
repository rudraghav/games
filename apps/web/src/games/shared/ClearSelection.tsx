/** A dock's way to put a chosen card back. It keeps its place, unseen, while nothing is chosen. */
export function ClearSelection({ selected, onClear }: { selected: boolean; onClear: () => void }) {
  return (
    <button
      className="text-button action-clear"
      data-empty={!selected}
      disabled={!selected}
      tabIndex={selected ? 0 : -1}
      onClick={onClear}
    >
      Clear selection
    </button>
  );
}
