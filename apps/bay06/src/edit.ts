import { useEffect, useRef, useState } from 'react';
import { start, readCar, readRoom, type Work } from './model';
import type { Design } from './api';

export type Document = Work & { carRef?: Ref; roomRef?: Ref };
type Ref = Pick<Design, 'id' | 'name' | 'revision'>;
export const reference = ({ id, revision, name }: Design) => ({ id, revision, name });
type State = { doc: Document; past: Document[]; future: Document[] };
export function restore(key: string): Document {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (draft)
      return {
        car: readCar(draft.car),
        layout: readRoom(draft.layout),
        carRef: draft.carRef,
        roomRef: draft.roomRef,
      };
  } catch {
    /* A corrupt draft must never block access to the saved library. */
  }
  return start;
}
export function change(state: State, patch: Partial<Document>, merge = false): State {
  return {
    doc: { ...state.doc, ...patch },
    past: merge ? state.past : [...state.past.slice(-59), state.doc],
    future: [],
  };
}
export function travel(state: State, direction: 'past' | 'future'): State {
  const from = state[direction],
    to = direction === 'past' ? 'future' : 'past';
  if (!from.length) return state;
  return {
    ...state,
    [direction]: from.slice(0, -1),
    [to]: [...state[to], state.doc],
    doc: from[from.length - 1],
  };
}
export function useEditor(player: string) {
  const key = 'bay06-v1-' + player;
  const [state, set] = useState<State>(() => ({ doc: restore(key), past: [], future: [] }));
  const prev = useRef({ time: 0, control: '' });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(state.doc));
    } catch {
      /* Server saves remain available. */
    }
  }, [key, state.doc]);
  const edit = (patch: Partial<Document>, control = '') => {
    const time = performance.now();
    const merge = !!control && prev.current.control === control && time - prev.current.time < 480;
    prev.current = { time, control };
    set((s) => change(s, patch, merge));
  };
  const history = (direction: 'past' | 'future') => {
    prev.current.control = '';
    set((s) => travel(s, direction));
  };
  function markSaved(item: Design) {
    const ref = item.kind === 'car' ? 'carRef' : 'roomRef';
    const latest = reference(item);
    const sync = (d: Document) => (d[ref]?.id === item.id ? { ...d, [ref]: latest } : d);
    set((s) => ({
      doc: { ...s.doc, [ref]: latest },
      past: s.past.map(sync),
      future: s.future.map(sync),
    }));
  }
  return { state, edit, history, markSaved, clear: () => sessionStorage.removeItem(key) };
}
