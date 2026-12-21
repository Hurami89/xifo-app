import type { Track } from './catalog';
import type { Transport, TransportEvents, TransportState } from './transport';

type Mode = 'Radio' | 'Album' | 'Playlist' | 'Favorites' | 'Podcasts';
const blank = (): TransportState => ({ position: 0, duration: 0, playing: false, loading: false });
const limit = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
function shuffled(ids: string[], last?: string) {
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (a.length > 1 && a[0] === last) [a[0], a[1]] = [a[1], a[0]];
  return a;
}
function defaults() {
  return {
    volume: 0.7, muted: false, shuffle: false, repeat: false, commercials: true, minSongs: 8, minMinutes: 25,
    playlist: [] as string[], favorites: [] as string[], exclude: [] as string[], history: [] as string[],
    lastQueue: [] as string[], lastIndex: 0,
    bag: [] as string[], cycle: [] as string[], lastSpot: '', progress: {} as Record<string, number>,
  };
}
export type Preferences = ReturnType<typeof defaults>;
export const STORE = 'xifo.vsr.companion.1';

// The app shell owns this object. UI mounts and tab switches never change playback.
export class Session {
  prefs = defaults();
  mode: Mode | null = null;
  status = blank();
  error = '';
  queue: string[] = [];
  cursor = 0;
  current: Track | undefined;
  ready = false;
  readonly tracks = new Map<string, Track>();
  private listeners = new Set<() => void>();
  private revision = 0;
  private order: string[] = [];
  private heard = 0;
  private completed = 0;
  private failedSpots = new Set<string>();
  private transport: Transport;
  private lastSave = 0;
  private heardAt = 0;
  private retryAt = 0;
  private loaded = false;
  private inSession = false;
  private recorded = false;
  private played = new Set<number>();
  constructor(
    catalog: Track[], create: (events: TransportEvents) => Transport,
    private write: (p: Preferences) => void,
    private quietLoops: (on: boolean) => void,
  ) {
    for (const t of catalog) if (t.source != null) this.tracks.set(t.id, t);
    this.transport = create({
      status: s => this.tick(s), ended: () => this.next(true), error: m => this.fail(m),
      action: (cmd, value) => {
        if (!this.mode) return;
        if (cmd === 'play' && !this.active) this.toggle();
        if (cmd === 'pause' && this.active) this.toggle();
        if (cmd === 'next' && this.canNext) this.next();
        if (cmd === 'previous' && this.canPrev) this.previous();
        if (cmd === 'stop') this.stop();
        if (cmd === 'seek' && value != null) this.seek(value);
      },
    });
  }
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.revision;
  private changed(save = false) {
    if (save && this.ready) this.write(this.prefs);
    this.revision++;
    this.listeners.forEach(f => f());
  }
  restore(raw: Partial<Preferences> | null) {
    const p = this.prefs;
    if (raw && typeof raw === 'object') {
      for (const k of ['muted','shuffle','repeat','commercials'] as const) {
        if (typeof raw[k] === 'boolean') p[k] = raw[k]!;
      }
      if (Number.isFinite(raw.volume)) p.volume = limit(raw.volume!, 0, 1);
      if (Number.isInteger(raw.minSongs)) p.minSongs = limit(raw.minSongs!, 3, 20);
      if (Number.isInteger(raw.minMinutes)) p.minMinutes = limit(raw.minMinutes!, 5, 60);
      for (const k of ['playlist','favorites','exclude','history','bag','cycle','lastQueue'] as const) {
        const role = k === 'bag' || k === 'cycle' ? 'spot' : 'song';
        if (Array.isArray(raw[k])) p[k] = raw[k]!.filter(id => this.tracks.get(id)?.role === role);
      }
      if (Number.isInteger(raw.lastIndex)) p.lastIndex = limit(raw.lastIndex!,0,Math.max(0,p.lastQueue.length-1));
      if (raw.lastSpot && this.tracks.get(raw.lastSpot)?.role === 'spot') p.lastSpot = raw.lastSpot;
      for (const [id, seconds] of Object.entries(raw.progress || {})) {
        if (this.tracks.get(id)?.role === 'episode' && Number.isFinite(seconds) && seconds > 0) p.progress[id] = seconds;
      }
    }
    this.transport.volume(p.volume, p.muted);
    this.ready = true;
    this.changed();
  }
  get pool() {
    return [...this.tracks.values()].filter(t => t.role === 'song' && t.radio && !this.prefs.exclude.includes(t.id)).map(t => t.id);
  }
  get active() { return this.status.playing || this.status.loading; }
  get isMusic() { return !!this.mode && this.mode !== 'Radio' && this.mode !== 'Podcasts'; }
  get canNext() {
    if (this.mode === 'Radio') return this.pool.length > 1 || (this.pool.length > 0 && !this.pool.includes(this.current?.id || ''));
    return this.mode === 'Podcasts' ? this.cursor + 1 < this.queue.length : this.queue.length > 1;
  }
  get canPrev() {
    if (this.mode === 'Radio') return this.current?.role !== 'spot' && this.radioPrevious() >= 0;
    return this.mode === 'Podcasts' ? this.cursor > 0 : this.queue.length > 1;
  }
  get seekable() { return this.loaded && this.mode !== 'Radio' && !this.error && this.status.duration > 0; }
  private remember() {
    if (this.current?.role !== 'episode' || !this.status.duration) return false;
    const id = this.current.id;
    const saved = this.prefs.progress[id];
    const { position, duration } = this.status;
    if (position >= 5 && position < duration - 10) this.prefs.progress[id] = Math.floor(position);
    else delete this.prefs.progress[id];
    return this.prefs.progress[id] !== saved;
  }
  flush = () => {
    // Preferences are saved at the point of change. Only a live podcast may
    // have additional progress. An idle tab must never save a stale snapshot.
    if (this.ready && this.remember()) this.write(this.prefs);
  };
  private tick(s: TransportState) {
    if (!this.current) return;
    const prev = this.status;
    const now = Date.now();
    if (this.mode === 'Radio' && this.current.role === 'song' && prev.playing) {
      this.heard += Math.max(0, Math.min(s.position - prev.position, (now - this.heardAt)/1000 + 0.1));
    }
    this.heardAt = now;
    this.status = s;
    let save = false;
    if (s.playing && !this.recorded) {
      // Wait for ownership before replacing the saved queue. The browser
      // may still refuse this request because another tab is listening.
      this.recorded = true;
      this.inSession = true;
      this.saveQueue();
      if (this.current.role === 'song') {
        if (this.mode === 'Radio') this.played.add(this.cursor);
        this.prefs.history = [...this.prefs.history.slice(-49), this.current.id];
      }
      save = true;
    }
    if (this.mode === 'Podcasts' && (!s.playing || now - this.lastSave >= 4000)) {
      save = this.remember() || save;
      this.lastSave = now;
    }
    this.changed(save);
  }
  private resetInterval() { this.completed = 0; this.heard = 0; }
  private takeSpot() {
    const p = this.prefs;
    if (!p.commercials || this.completed < p.minSongs || this.heard < 60 * p.minMinutes) return;
    const pool = [...this.tracks.values()].filter(t => t.role === 'spot' && !this.failedSpots.has(t.id)).map(t => t.id);
    if (!pool.length) return;
    p.bag = p.bag.filter(id => pool.includes(id));
    if (!p.bag.length) {
      p.bag = shuffled(pool, p.lastSpot);
      if (pool.length > 2 && p.cycle.join() === p.bag.join()) [p.bag[1], p.bag[2]] = [p.bag[2], p.bag[1]];
      p.cycle = p.bag.slice();
    }
    p.lastSpot = p.bag.shift()!;
    this.resetInterval();
    return p.lastSpot;
  }
  private fail(message: string) {
    if (this.current?.role === 'spot') {
      this.failedSpots.add(this.current.id);
      this.advance(false, this.active);
      return;
    }
    this.loaded = false;
    this.status = { ...this.status, playing: false, loading: false };
    this.error = message;
    this.quietLoops(false);
    this.changed();
  }
  private load(id: string, position?: number) {
    const t = this.tracks.get(id);
    if (!t) { this.stop(); return; }
    this.current = t;
    this.recorded = false;
    this.error = '';
    this.loaded = true;
    this.status = blank();
    this.retryAt = position ?? this.prefs.progress[t.id] ?? 0;
    this.quietLoops(true);
    this.transport.load({ ...t, radioMode: this.mode === 'Radio' }, this.retryAt);
    this.changed();
  }
  private saveQueue() {
    if (!this.isMusic) return;
    this.prefs.lastQueue = this.queue.slice();
    this.prefs.lastIndex = this.cursor;
  }
  playNext(id: string) {
    if (!this.isMusic || this.tracks.get(id)?.role !== 'song' || !this.current) return;
    this.queue.splice(this.cursor+1,0,id);
    this.order.splice(this.order.indexOf(this.current.id)+1,0,id);
    this.inSession = true;
    this.saveQueue();
    this.changed(true);
  }
  moveUp(i: number) {
    const list = this.prefs.playlist;
    if (i < 1 || i >= list.length) return;
    [list[i-1],list[i]] = [list[i],list[i-1]];
    this.changed(true);
  }
  start(mode: Mode, ids: string[] = [], index = 0, firstInOrder = false) {
    if (!this.ready) return;
    const list = mode === 'Radio' ? this.pool : ids.filter(id =>
      this.tracks.get(id)?.role === (mode === 'Podcasts' ? 'episode' : 'song'));
    if (!list.length) return;
    this.flush();
    this.mode = mode;
    this.played.clear();
    this.resetInterval();
    this.order = list.slice();
    this.cursor = limit(index, 0, list.length - 1);
    this.queue = list;
    if (mode === 'Radio') {
      this.queue = shuffled(list, this.prefs.history.at(-1)); this.cursor = 0;
    } else if (this.isMusic && this.prefs.shuffle && !firstInOrder) {
      const chosen = list.splice(this.cursor,1)[0];
      this.queue = [chosen, ...shuffled(list)]; this.cursor = 0;
    }
    this.load(this.queue[this.cursor]);
  }
  jump(i: number) {
    if (i < 0 || i >= this.queue.length || (this.mode === 'Radio' && !this.pool.includes(this.queue[i]))) return;
    this.flush(); this.cursor = i; this.load(this.queue[i]);
  }
  next(natural = false) {
    this.advance(natural, true);
  }
  private advance(natural: boolean, play: boolean) {
    if (!this.current || !this.mode) return;
    if (this.mode === 'Radio') {
      const pool = this.pool;
      if (!pool.length) { this.stop(); return; }
      if (natural && this.current.role === 'song') {
        this.completed++;
        const spot = this.takeSpot();
        if (spot) { this.load(spot); return; }
      }
      let forward = this.cursor + 1;
      while (forward < this.queue.length && !pool.includes(this.queue[forward])) forward++;
      if (forward >= this.queue.length) {
        const lost = Math.max(0,this.queue.length-50);
        this.played = new Set([...this.played].filter(i => i>=lost).map(i => i-lost));
        this.queue = [...this.queue.slice(-50), ...shuffled(pool, this.queue[this.cursor])];
        this.cursor = this.queue.length - pool.length;
      } else this.cursor = forward;
    } else {
      if (natural && this.current.role === 'episode') {
        delete this.prefs.progress[this.current.id];
        this.write(this.prefs);
      } else this.flush();
      if (this.cursor + 1 === this.queue.length) {
        this.cursor = 0;
        if (natural && (!this.prefs.repeat || this.mode === 'Podcasts')) {
          this.transport.stop(); this.loaded = false; this.status = blank();
          this.current = this.tracks.get(this.queue[0]); this.quietLoops(false);
          this.saveQueue();
          this.changed(true); return;
        }
        if (this.isMusic && this.prefs.shuffle) this.queue = shuffled(this.queue, this.current.id);
      } else this.cursor++;
    }
    if (play) this.load(this.queue[this.cursor]);
    else {
      // Turning off commercials discards a paused spot but is not a Play
      // gesture. Keep the following song cued and the game loops quiet.
      this.transport.stop();
      this.loaded = false;
      this.status = blank();
      this.current = this.tracks.get(this.queue[this.cursor]);
      this.changed(true);
    }
  }
  private radioPrevious() {
    const pool = this.pool;
    for (let i = this.cursor - 1; i >= Math.max(0,this.cursor-50); i--) {
      if (this.played.has(i) && pool.includes(this.queue[i])) return i;
    }
    return -1;
  }
  previous() {
    if (!this.canPrev) return;
    let i = this.cursor - 1;
    if (this.mode === 'Radio') i = this.radioPrevious();
    this.jump(i < 0 ? this.queue.length - 1 : i);
  }
  toggle() {
    if (!this.current) { this.start('Radio'); return; }
    if (!this.loaded) this.load(this.current.id, this.error ? this.status.position || this.retryAt : undefined);
    else if (this.active) { this.transport.pause(); this.flush(); }
    else this.transport.play();
  }
  seek(seconds: number) {
    if (!this.seekable || !Number.isFinite(seconds)) return;
    this.transport.seek(limit(seconds,0,this.status.duration));
  }
  volume(v: number, muted = false) {
    this.prefs.volume = limit(Math.round(v * 100)/100, 0, 1);
    this.prefs.muted = muted;
    this.transport.volume(this.prefs.volume, muted);
    this.changed(true);
  }
  configure(changes: Partial<Pick<Preferences, 'commercials'|'minSongs'|'minMinutes'|'shuffle'|'repeat'>>) {
    Object.assign(this.prefs, changes);
    if (changes.commercials != null) {
      this.resetInterval();
      if (!changes.commercials && this.current?.role === 'spot') this.advance(false, this.active);
    }
    if (changes.shuffle != null && this.isMusic && this.current) {
      const id = this.current.id;
      this.queue = this.order.slice();
      this.cursor = this.queue.indexOf(id);
      if (changes.shuffle) {
        this.queue.splice(this.cursor,1); this.queue = [id,...shuffled(this.queue)]; this.cursor = 0;
      }
      this.saveQueue();
    }
    this.changed(true);
  }
  edit(key: 'favorites'|'playlist'|'exclude', id: string, removeIndex?: number) {
    if (this.tracks.get(id)?.role !== 'song') return;
    const list = this.prefs[key];
    const i = removeIndex ?? (key === 'playlist' ? -1 : list.indexOf(id));
    if (i >= 0) list.splice(i, 1); else list.push(id);
    if (this.mode === 'Radio' && key === 'exclude') {
      const pool = this.pool;
      const past = this.queue.slice(0, this.cursor + 1);
      const future = this.queue.slice(this.cursor + 1).filter(t => pool.includes(t));
      if (pool.includes(id) && !past.includes(id) && !future.includes(id)) future.push(id);
      this.queue = [...past, ...future];
    }
    // A hand-built playlist is independent of the active source. Edits never interrupt it.
    this.changed(true);
  }
  stop() {
    this.remember();
    if (this.inSession && this.loaded) this.saveQueue();
    this.transport.stop();
    this.loaded = false; this.current = undefined; this.status = blank(); this.error = '';
    this.mode = null; this.queue = []; this.cursor = 0;
    this.quietLoops(false);
    this.changed(this.inSession);
    this.inSession = false;
  }
  dispose() { this.flush(); this.transport.dispose(); this.quietLoops(false); }
}
