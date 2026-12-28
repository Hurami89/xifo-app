// One live squad request per page ID. The server checks the actual mate ID, ownership and job rules.
import { getRandomBytes } from 'expo-crypto';
import { call, JOBS } from './armory';

export type LiveMate = { slot: number; id: number; name: string; main: string; sub: string };
export type SquadAction =
  | { kind: 'list' }
  | { kind: 'new'; name: string; job: string }
  | { kind: 'job' | 'sub'; mate: LiveMate; job: string }
  | { kind: 'rename'; mate: LiveMate; name: string };

export const validName = (name: string) => /^[A-Za-z]{3,15}$/.test(name);
const validMate = ({ slot, id }: LiveMate) =>
  Number.isInteger(slot) && slot >= 1 && slot <= 18 && Number.isSafeInteger(id) && id > 0;

export function squadLine(action: SquadAction) {
  if ('mate' in action && !validMate(action.mate)) throw new Error('Refresh the roster to check that slot.');
  if ('name' in action && !validName(action.name)) throw new Error('Use 3 to 15 letters for the name.');
  if ('job' in action && !JOBS.includes(action.job) && !(action.kind === 'sub' && action.job === 'NONE')) {
    throw new Error('Choose a job.');
  }
  switch (action.kind) {
    case 'list': return 'squadmates list';
    case 'new': return 'squadmates new ' + action.name + ' ' + action.job;
    case 'rename': return 'squadmates rename ' + action.mate.slot + ' ' + action.mate.id + ' ' + action.name;
    case 'job':
    case 'sub': return ['squadmates', action.kind, action.mate.slot, action.mate.id, action.job === 'NONE' ? 'none' : action.job].join(' ');
    default: throw new Error('Unknown squad action.');
  }
}

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const badReply = 'The roster response was incomplete. Refresh the live squad.';
const uncertain = 'The change may still go through. Refresh before trying again.';

function readMate(text: string): LiveMate {
  const parts = text.split('|');
  const [, slot, id, name, main, sub] = parts;
  const mate = { slot: Number(slot), id: Number(id), name, main, sub };
  if (parts.length !== 6 || !/^\d+$/.test(slot) || !/^\d+$/.test(id) || !validMate(mate) ||
      !validName(name) || !JOBS.includes(main) || (sub !== 'NONE' && !JOBS.includes(sub))) {
    throw new Error(badReply);
  }
  return mate;
}

// New pages can take up to one launcher polling interval to wake. A command is
// sent once only. Further requests fetch answers, even if the first one is slow.
export async function squadRequest(char: string, action: SquadAction, current: () => boolean, status: (s: string) => void) {
  const line = squadLine(action);
  const sid = Array.from(getRandomBytes(12), n => n.toString(16).padStart(2, '0')).join('');
  const rows: LiveMate[] = [];
  const deadline = Date.now() + 50000;
  let after = 0;
  let ask = '';
  let sent = false;
  let complete = false;
  const fail = (why: string) => new Error(action.kind === 'list' ? why : why + ' ' + uncertain);
  while (current() && Date.now() < deadline) {
    const lines = sent ? [] : [line];
    sent = true;
    const reply = await call('/gambits/talk', { char, sid, after, lines }, Math.min(10000, deadline - Date.now()));
    if (!current()) return null;
    if (reply?.unpaired) throw new Error('Pair this device again to manage your squad.');
    if (reply?.error) throw fail(String(reply.error));
    if (reply?.refused?.length) throw new Error('This world declined the request. Check that squad editing is enabled.');
    if (!Array.isArray(reply?.answers)) throw fail(badReply);
    for (const row of reply.answers) {
      if (!Array.isArray(row) || !Number.isSafeInteger(row[0]) || typeof row[1] !== 'string') throw fail(badReply);
      const [n, raw] = row;
      if (n <= after) continue;
      if (n !== after + 1) throw fail(badReply);
      after = n;
      const cut = raw.indexOf('\t');
      const id = raw.slice(0, cut);
      const text = raw.slice(cut + 1);
      if (cut <= 0 || !/^\d+$/.test(id) || (ask && ask !== id)) throw fail(badReply);
      ask = id;
      if (text === '!offline') throw new Error('Log in as ' + char + ' in the game, then refresh your live squad.');
      if (text.startsWith('!refused')) throw new Error(text.slice(8).trim() || 'The game declined the change.');
      if (text === '.') {
        if (!complete) throw fail(badReply);
        return rows.sort((a, b) => a.slot - b.slot);
      }
      if (complete) throw fail(badReply);
      if (text === 'MATES|OK') {
        complete = true;
      } else if (text.startsWith('MATE|')) {
        const mate = readMate(text);
        if (rows.some(m => m.slot === mate.slot || m.id === mate.id)) throw fail(badReply);
        rows.push(mate);
      } else throw fail(badReply);
    }
    status(reply.waiting ? 'Waiting for the world to pick up the request…' : 'Waiting for ' + char + ' in game…');
    await pause(reply.more ? 0 : 900);
  }
  if (!current()) return null;
  throw fail('No answer from the world. Check that ' + char + ' is logged in and the app connection is running.');
}
