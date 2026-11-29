/**
 * Decoration a table theme may draw around the play area: diwans along the long edges
 * and small props at the corners. It is empty, `aria-hidden` and hidden unless the
 * table frame carries a theme that draws it (see `games/table-themes.ts` and
 * `salon-table.css`), which also decides where each piece sits and when it is dropped.
 * Pieces are CSS backgrounds in fixed-size boxes, so nothing shifts while they load,
 * and they never take pointer events.
 */
export function TableDecor({ at }: { at: 'ring' | 'strip' }) {
  return (
    <div className="table-decor" data-decor-at={at} aria-hidden="true">
      <span data-decor="diwan" />
      <span data-decor="diwan" data-edge="far" />
      <span data-decor="lamp" />
      <span data-decor="tray" />
      <span data-decor="side-table" />
    </div>
  );
}
