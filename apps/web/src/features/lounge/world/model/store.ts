/** One value and the listeners told when it is replaced. React reads it through `useStore`. */
export class Store<T> {
  private listeners = new Set<() => void>();

  constructor(protected state: T) {}

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => void this.listeners.delete(notify);
  };
  /** The same object until the next change, so a session may compare it with its empty value. */
  snapshot = () => this.state;

  protected replace(next: T) {
    this.state = next;
    // A copy, because a listener may leave while it is being told.
    for (const notify of [...this.listeners]) notify();
  }
  protected patch(next: Partial<T>) {
    this.replace({ ...this.state, ...next });
  }
}
