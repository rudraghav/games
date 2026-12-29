'use client';
import { memo } from 'react';

/** The HTML elements the scene positions every frame, by person, table or cluster. */
export interface OverlayRegistry {
  tags: Map<string, HTMLElement>;
  bubbles: Map<string, HTMLElement>;
  /** By table, plus `door`: the sign on the doorway to a party's other spaces. */
  tables: Map<string, HTMLElement>;
  clusters: HTMLElement[];
  edge: HTMLElement | null;
  joystick: HTMLElement | null;
}

export const CLUSTER_POOL = 12;

export function createOverlayRegistry(): OverlayRegistry {
  return { tags: new Map(), bubbles: new Map(), tables: new Map(), clusters: [], edge: null, joystick: null };
}

/** The touch handler owns this empty layer so dragging never rerenders the page. */
export const JoystickLayer = memo(function JoystickLayer({ registry }: { registry: OverlayRegistry }) {
  return (
    <div
      aria-hidden="true"
      style={{ display: 'contents' }}
      ref={(element) => {
        registry.joystick = element;
      }}
    />
  );
});

function register(map: Map<string, HTMLElement>, id: string) {
  return (element: HTMLElement | null) => {
    if (element) map.set(id, element);
    else map.delete(id);
  };
}

export interface OverlayPerson {
  id: string;
  name: string;
  self: boolean;
}

/**
 * Name tags, chat bubbles, table labels and crowd counts drawn as ordinary text over the
 * canvas, so they stay crisp (13px and up) at any zoom. React renders them when people come
 * and go; the scene moves them and decides which fit. Hidden from assistive technology: the
 * list view carries the same facts and actions. The edge chip points at someone near you
 * who is off screen.
 */
export const WorldOverlay = memo(function WorldOverlay({
  registry,
  people,
  tables,
}: {
  registry: OverlayRegistry;
  people: readonly OverlayPerson[];
  tables: readonly { id: string }[];
}) {
  return (
    <div className="lounge-overlay" aria-hidden="true">
      {tables.map((table) => (
        <span key={table.id} ref={register(registry.tables, table.id)} className="lounge-table-label" data-spot={table.id} data-shown="false" />
      ))}
      {people.map((person) => (
        <span
          key={person.id}
          ref={register(registry.tags, person.id)}
          className="lounge-tag"
          data-person={person.id}
          data-self={person.self || undefined}
          data-shown="false"
        >
          <span className="lounge-tag-name">{person.self ? 'You' : person.name}</span>
          <span className="lounge-tag-badge">Seated</span>
        </span>
      ))}
      {people.map((person) => (
        // The words, and a tail the scene keeps pointing at the speaker when the bubble is
        // held inside the screen's edge.
        <span key={person.id} ref={register(registry.bubbles, person.id)} className="lounge-bubble" data-shown="false">
          <span className="lounge-bubble-text" />
          <i className="lounge-bubble-tail" />
        </span>
      ))}
      {Array.from({ length: CLUSTER_POOL }, (_, index) => (
        <span
          key={index}
          ref={(element) => {
            if (element) registry.clusters[index] = element;
          }}
          className="lounge-cluster"
          data-shown="false"
        />
      ))}
      <span
        ref={(element) => {
          registry.edge = element;
        }}
        className="lounge-edge"
        data-shown="false"
      />
    </div>
  );
});
