'use client';
import { memo } from 'react';

/** The HTML elements the scene positions every frame, by person or table id. */
export interface OverlayRegistry {
  tags: Map<string, HTMLElement>;
  bubbles: Map<string, HTMLElement>;
  tables: Map<string, HTMLElement>;
}

export function createOverlayRegistry(): OverlayRegistry {
  return { tags: new Map(), bubbles: new Map(), tables: new Map() };
}

function register(map: Map<string, HTMLElement>, id: string) {
  return (element: HTMLElement | null) => {
    if (element) map.set(id, element);
    else map.delete(id);
  };
}

/**
 * Name tags, chat bubbles and table labels drawn as ordinary text over the canvas, so they stay
 * crisp and readable (13px and up) at any zoom. React renders them when people come and go; the
 * scene moves them and decides which tags fit. Decorative to assistive technology: the list view
 * carries the same facts.
 */
export const WorldOverlay = memo(function WorldOverlay({
  registry,
  people,
  tables,
  selfId,
}: {
  registry: OverlayRegistry;
  people: readonly { id: string; name: string }[];
  tables: readonly { id: string; label: string }[];
  selfId: string;
}) {
  return (
    <div className="lounge-overlay" aria-hidden="true">
      {tables.map((table) => (
        <span key={table.id} ref={register(registry.tables, table.id)} className="lounge-table-label" data-shown="false">
          {table.label}
        </span>
      ))}
      {people.map((person) => (
        <span
          key={person.id}
          ref={register(registry.tags, person.id)}
          className="lounge-tag"
          data-self={person.id === selfId ? 'true' : undefined}
          data-shown="false"
        >
          {person.id === selfId ? 'You' : person.name}
        </span>
      ))}
      {people.map((person) => (
        <span key={person.id} ref={register(registry.bubbles, person.id)} className="lounge-bubble" data-shown="false" />
      ))}
    </div>
  );
});
