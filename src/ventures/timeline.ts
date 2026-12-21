import type { Ev } from './api';

export type Phase = 'road' | 'fight' | 'rest' | 'home';

/** Read the hub's chronological plan without counting future rewards or replaying a defeated target. */
export function stateAt(events: Ev[], sec: number, over: boolean) {
  const arrival = events.find(e => e.k === 'arrive');
  const arriveAt = arrival?.t ?? 0;
  const joinAt = events.find(e => e.k === 'party')?.t ?? arriveAt;
  let camp = arrival?.camp ?? '';
  let last: Ev | null = null;
  let latest: Ev | null = null;
  let next: Ev | null = null;
  let kills = 0;
  let exp = 0;
  let restUntil = 0;
  let fightStart = arriveAt;

  for (const e of events) {
    if (e.t > sec) {
      // A pending party invitation doesn't interrupt the current encounter. A move or rest does.
      if (e.k === 'party') continue;
      if (e.k === 'kill' && (!e.c || e.c === camp)) next = e;
      break;
    }
    if (e.k === 'home') break;
    if (e.k === 'leave') continue;
    latest = e;
    switch (e.k) {
      case 'arrive':
      case 'move':
        if (e.camp) camp = e.camp;
        fightStart = e.t;
        break;
      case 'rest':
        // The hub can start a rest at the exact timestamp of a kill.
        restUntil = e.t + (e.d ?? 0);
        break;
      case 'kill':
        last = e;
        kills++;
        exp += e.x ?? 0;
        fightStart = e.t;
        break;
    }
  }

  const phase: Phase = over ? 'home' : sec < arriveAt ? 'road' : sec < restUntil ? 'rest' : 'fight';
  const fighting = phase === 'fight' ? next : null;
  const from = Math.max(fightStart, restUntil);
  // The hub records defeat times, not individual hits. Only interpolate within this fight.
  const hp = fighting ? Math.max(0.03, Math.min(1, (fighting.t - sec) / Math.max(1, fighting.t - from))) : 1;
  const roadT = arriveAt > 0 ? Math.max(0, Math.min(1, sec / arriveAt)) : 1;
  return { phase, camp, fighting, last, hp, roadT, joined: sec >= joinAt, kills, exp, latest };
}
