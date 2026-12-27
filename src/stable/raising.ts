// The game owns the bird. These are display rules for its Chocobo Raising sheet
// (constants.lua, care_plan.lua and event_vm.lua). Never predict a stat change.
export type Food = { id: number; name: string; count: number };
export type Extra = { key: string; a: number; b: number; c: number; label: string };
export type Bird = {
  extras?: Extra[];
  id: number; name: string; at: number; last: number; enabled: boolean; created: number; stage: number; day: number;
  dayLength: number; location: number; firstName: string; lastName: string; color: number; sex: number;
  strength: number; endurance: number; discernment: number; receptivity: number; affection: number; energy: number;
  hunger: number; conditions: number; ability1: number; ability2: number; personality: number;
  carePlan: number; lockedPlan: number; foods: Food[];
};
export const SERVICES = {
  story: 'Tell a story', scold: 'Scold', compete: 'Compete', name: 'Name your chocobo', egg: 'Submit egg',
  ticket: 'Buy a honeymoon ticket', date: 'Start a honeymoon', claim: 'Collect the egg',
  register: 'Register a mount', card: 'Issue a Chococard', quest: 'Visit Hantileon', receive: 'Collect whistle',
  refill: 'Refill whistle', replace: 'Replace whistle', retire: 'Retire', giveup: 'End raising',
  collect: 'Collect retirement items', special: 'Feed special food', force: 'Feed while full',
  buy: 'Buy chocobo supplies', meal: 'Serve a meal', forcemeal: 'Serve a meal while full', white: 'Return white handkerchief',
  owner: 'Ask about the lost chick', finish: 'Close the lost chick search',
};
export type Service = keyof typeof SERVICES;
export const extras = (b: Bird, key: string) => (b.extras || []).filter(x => x.key === key);
export const detail = (b: Bird, key: string) => extras(b, key)[0] ?? {a:0,b:0,c:0,key,label:''};
export type Care = { action: 'watch' | 'walk' | 'report' | 'feed' | 'plan' | Service; arg: number; slot: number; days: number };
type Art = { priorStage?: number; appearance?: number; color?: number; partner?: number; outcome?: number };
export type Waiting = Care & Art & { id: number; at: number; handed: boolean };
export type Visit = Art & Pick<Waiting, 'id' | 'action' | 'arg'>;
export type Entry = { id: number; text: string; at: number; ok: boolean } &
  Partial<Visit & { charId: number; created: number; stage: number }>;
export type Stable = { char: Bird | null; waiting: Waiting[]; results: Entry[]; notes: { at: number; text: string }[]; now: number };
export type Answer = Partial<Stable> & { ok?: boolean; offline?: boolean; unpaired?: boolean; error?: string };

// The order of the original requests is authoritative, even after a batch poll.
// A delivery receipt or a change in inventory alone cannot confirm a visit.
export function confirmed(previous: Stable | undefined, next: Stable, queue: Visit[]): Visit[] {
  const b = next.char;
  if (!previous?.char || !b?.enabled || previous.char.id !== b.id) return [];
  const changed = previous.char.created !== b.created;
  const playing = changed ? [] : queue;
  const completed = previous.waiting.flatMap(w => {
    const receipt = next.results.find(r => r.ok && r.id === w.id);
    if (!receipt || next.waiting.some(p => p.id === w.id) || w.id > b.last || playing.some(v => v.id === w.id)) return [];
    if (changed && (!['egg','retire','giveup','collect'].includes(w.action) ||
        receipt.created !== b.created || receipt.charId !== b.id || receipt.action !== w.action)) return [];
    return [receipt.outcome ? {...w, outcome:receipt.outcome} : w];
  });
  return completed.length ? [...playing, ...completed] : playing;
}

export function replay(entry: Entry, bird: Bird | null): Visit | undefined {
  if (!entry.ok || !bird?.enabled || entry.id > bird.last || !entry.action || entry.arg == null ||
    entry.charId !== bird.id || entry.created !== bird.created || artStage(entry.stage || 0) !== artStage(bird.stage)) return;
  const { id, action, arg } = entry;
  const visual: Visit = { id, action, arg };
  for (const key of ['priorStage', 'color', 'partner', 'outcome', 'appearance'] as const)
    if (entry[key] !== undefined) visual[key] = entry[key];
  return visual;
}

export const STAGES = ['', 'Egg', 'Chick', 'Adolescent', 'Adult', 'Adult', 'Adult', 'Retirement'];
export const COLORS = ['Yellow', 'Black', 'Blue', 'Red', 'Green'];
export const LOCATIONS = ['', "San d’Oria", 'Bastok', 'Windurst'];
export const PERSONALITIES = ['Very easygoing', 'Ill-tempered', 'Very patient', 'Quite sensitive', 'Enigmatic'];
export const ABILITIES = ['', 'Gallop', 'Canter', 'Burrow', 'Bore', 'Auto Regen', 'Treasure Finder'];
export const PLANS = ['Basic care', 'Rest', 'Take a walk', 'Listen to music', 'Exercise alone', 'Exercise in a group',
  'Play with children', 'Play with chocobos', 'Carry packages', 'Exhibit to the public', 'Deliver messages',
  'Dig for treasure', 'Act in a play'];
export const FOCUS = ['All four stats', 'Recovery', 'Strength & endurance', 'Discernment & receptivity',
  'Strength', 'Endurance', 'Discernment', 'Receptivity', 'Strength & endurance', 'Discernment & receptivity',
  'Strength', 'Discernment', 'Receptivity'];
export const WALKS = ['', 'Short walk', 'Regular walk', 'Long walk'];
export const COSTS = ['', '24–30', '32–40', '38–48'];
const CONDITIONS = ['Injured', 'Sick', 'Stomachache', 'Lonely', 'High spirits', 'Sleeping', 'Very ill', 'Bored',
  'Spoiled', 'Run away', 'Lovesick', 'Crying at night', 'Full of energy', 'Bright and focused'];

export const conditions = (bird: Bird) => CONDITIONS.filter((_, bit) => bird.conditions & (1 << bit));
export const sleeping = (bird: Bird) => !!(bird.conditions & (1 << 5));
export const away = (bird: Bird) => !!(bird.conditions & (1 << 9));
export const plansFor = (stage: number) => PLANS.slice(0, [0, 1, 4, 10, 13, 13, 13, 0][stage] ?? 0);
export function artStage(stage: number) {
  return !stage ? 'empty' : stage === 1 ? 'egg' : stage === 2 ? 'chick' : stage === 3 ? 'adolescent' : 'adult';
}

export function birdName(b: Bird) {
  if (b.stage === 1) return 'Chocobo egg';
  if (!b.firstName || (b.firstName === 'Chocobo' && b.lastName === 'Chocobo'))
    return b.stage === 2 ? 'Little chick' : 'Your chocobo';
  return b.firstName + b.lastName;
}

export function schedule(word: number) {
  return [24, 16, 8, 0].map(shift => {
    const days = (word >>> (shift + 4)) & 15;
    return days ? { days, plan: (word >>> shift) & 15 } : { days: 7, plan: 0 };
  });
}

export function duration(seconds: number) {
  const mins = Math.ceil(seconds / 60);
  return mins < 60 ? mins + 'm' : Math.floor(mins / 60) + 'h' + (mins % 60 ? ' ' + mins % 60 + 'm' : '');
}

export const untilReport = (b: Bird, now: number) => b.created + b.day * b.dayLength - now;
export const care = (action: Care['action'], arg = 0, slot = 0, days = 0): Care => ({ action, arg, slot, days });

export function request(b: Bird, queue: Waiting[], action: Care) {
  return { char: b.name, charId: b.id, created: b.created, day: b.day,
    after: queue.length ? queue[queue.length - 1].id : b.last, ...action };
}

export function portions(b: Bird, waiting: Waiting[]) {
  if (b.stage < 2 || b.hunger >= 224) return [];
  return b.foods.map(f => ({ ...f, count: f.count - waiting.filter(w => w.action === 'feed' && w.arg === f.id).length }))
    .filter(f => f.count > 0 && (!sleeping(b) || f.id === 2197));
}

export function label(b: Bird, w: Care) {
  switch (w.action) {
    case 'buy': return 'Buy '+(w.slot%100)+' × '+(b.extras?.find(x=>
      (x.key==='shop' || x.key==='auction') && x.a===w.arg)?.label || 'chocobo supplies');
    default: return SERVICES[w.action];
    case 'watch': return b.stage === 1 ? 'Watch over the egg' : 'Watch over';
    case 'walk': return WALKS[w.arg];
    case 'feed': return 'Feed ' + (b.foods.find(f => f.id === w.arg)?.name || 'item #' + w.arg);
    case 'report': return 'Collect report';
    case 'plan': return 'Slot ' + (w.slot + 1) + ' · ' + PLANS[w.arg] + ' · ' + w.days + (w.days === 1 ? ' day' : ' days');
  }
}
