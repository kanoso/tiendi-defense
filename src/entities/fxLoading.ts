/**
 * Which effect sheets are on their way, across scenes. The menu starts loading
 * them; a game opened before they all arrive must not queue them again (the
 * texture would be added twice) and simply waits for them, drawing by hand meanwhile.
 */
export class FxLoadTracker {
  private readonly pending = new Set<string>();

  /** The keys to queue now: neither loaded nor already on their way. They are marked as on their way. */
  claim(keys: readonly string[], loaded: (key: string) => boolean): string[] {
    const claimed = keys.filter((key) => !loaded(key) && !this.pending.has(key));
    for (const key of claimed) this.pending.add(key);
    return claimed;
  }

  arrived(key: string): void {
    this.pending.delete(key);
  }

  /** Keys whose load failed or was cut short: whoever needs them next queues them again. */
  dropped(keys: Iterable<string>): void {
    for (const key of keys) this.pending.delete(key);
  }
}
