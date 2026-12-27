// The game sends its own stable, food and results through the paired launcher.
// This screen only queues care. The bird never grows on the device clock.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { call, Card } from './armory';
import { Btn, C, F, Pane, T, Win } from './ui';
import { useVentureFocus } from './ventures/playback';
import Trainer, { SupplyIcon } from './stable/Trainer';
import StableScene, { StagePortrait } from './stable/Scene';
import {
  ABILITIES, Answer, Bird, COLORS, COSTS, Care, FOCUS, LOCATIONS, PERSONALITIES, PLANS, STAGES, Stable, WALKS,
  Visit, Waiting, artStage, away, birdName, care, conditions, confirmed, duration, label, plansFor, portions, replay, request, schedule,
  sleeping, untilReport, detail, SERVICES,
} from './stable/raising';

type Props = {
  active: boolean; cards: Card[] | null; selectedName?: string; select: (name: string) => void;
  paired: boolean; loading: boolean; reload: () => void; goMe: () => void;
};
type Tab = 'care' | 'plan' | 'growth' | 'trainer' | 'log';
const tabs: {id: Tab; label: string}[] = [
  {id: 'care', label: 'Care'}, {id: 'plan', label: 'Schedule'}, {id: 'growth', label: 'Growth'},
  {id: 'trainer', label: 'Trainer'}, {id: 'log', label: 'Log'},
];

function Empty({ title, children, active, visit, onPlayed }: { visit?: Visit; onPlayed?: (id: number) => void; title: string; children: React.ReactNode; active: boolean }) {
  return <Win title="" bodyStyle={s.flush}>
    <StableScene active={active} stage="empty" color="yellow" visit={visit} onPlayed={onPlayed} />
    <View style={s.pad}><T style={s.title}>{title}</T>{children}</View>
  </Win>;
}

export default function StableScreen({active, cards, selectedName, select, paired, loading, reload, goMe}: Props) {
  const visible = useVentureFocus(active);
  const page = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const showScene = useCallback(() => page.current?.scrollTo({y: 0, animated: false}), []);
  const selected = cards?.find(c => c.name === selectedName) || cards?.[0];
  const hc = selected?.hardcore;
  return <ScrollView ref={page} style={s.scroll} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    {!paired || !selected ?
      <Empty title={loading ? 'Checking your roster…' : 'A stall of your own'} active={visible}>
        {!loading && <>
          <T style={s.text}>{paired ? 'Sync your characters on the launcher’s Characters page, then refresh here.'
            : 'Choose Pair App on the launcher’s Characters page, then enter the code in Me.'}</T>
          <Btn label={paired ? 'Refresh roster' : 'Go to Me'} onPress={paired ? reload : goMe} primary />
        </>}
      </Empty> :
      <>
        {(cards?.length || 0) > 1 && <View style={s.row}>
          {cards?.map(c => <Btn key={c.name} label={c.name} small active={c.name === selected.name} onPress={() => select(c.name)} />)}
        </View>}
        {hc?.dead || (hc?.mode === 6 && !hc.plus) ?
          <Empty title="Stable unavailable" active={visible}>
            <T style={s.text}>{hc.dead ? 'A fallen character can’t request care.' : 'Era characters tend their chocobos in the game.'}</T>
          </Empty> :
          <Stall key={selected.name} name={selected.name} active={visible} goMe={goMe} showScene={showScene} />}
      </>}
  </ScrollView>;
}

function Stall({ name, active, goMe, showScene }: { name: string; active: boolean; goMe: () => void; showScene: () => void }) {
  const [data, setData] = useState<Stable>();
  const previous = useRef<Stable | undefined>(undefined);
  const [visits, setVisits] = useState<Visit[]>([]);
  const finish = useCallback((id: number) => setVisits(list => list[0]?.id === id ? list.slice(1) : list), []);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [unpaired, setUnpaired] = useState(false);
  const [offline, setOffline] = useState(false);
  const writing = useRef(false);
  const reading = useRef(false);
  const revision = useRef(0);
  const sync = useCallback(async (body?: ReturnType<typeof request>) => {
    // A read already in flight must never replace the answer to a tap.
    if (writing.current || (!body && reading.current)) return;
    const ticket = ++revision.current;
    if (body) { writing.current = true; setSending(true); }
    else reading.current = true;
    const out: Answer = await call(body ? '/stable/wish' : '/stable?char=' + encodeURIComponent(name), body, 12000);
    if (body) { writing.current = false; setSending(false); }
    else reading.current = false;
    if (ticket !== revision.current) return;
    setUnpaired(!!out.unpaired);
    const received = out.char === null || (out.char && out.char.name === name);
    if (!received || !out.now || !out.results || !out.notes || !out.waiting) {
      if (out.unpaired || !out.offline) {
        previous.current = undefined;
        setData(undefined);
        setVisits([]);
      }
      setOffline(true);
      setMessage(out.error?.includes('404') ? 'This Hub needs the Chocobo Raising update.' :
        body && out.offline ? 'Couldn’t confirm this request. Refresh and check the queue and log before trying again.' :
          out.error || 'Couldn’t read the stable. Refresh before sending more care.');
      return;
    }
    const before = previous.current;
    previous.current = out as Stable;
    setVisits(list => confirmed(before, out as Stable, list));
    setData(out as Stable);
    if (body && out.ok) showScene();
    setOffline(false);
    setMessage(out.error || '');
  }, [name, showScene]);

  const pending = !!data?.waiting.length;
  useEffect(() => {
    if (!active) return;
    void sync();
    const timer = setInterval(() => { void sync(); }, pending ? 5000 : 20000);
    return () => clearInterval(timer);
  }, [active, pending, sync]);

  const b = data?.char;
  const trainer = b?.enabled && data && detail(b,'guard').a ? (
    <Trainer key={b.id + '-' + b.created} bird={b} now={data.now} busy={sending || offline || pending}
      send={action => void sync(request(b, data.waiting, action))} />
  ) : null;
  const history = data && <History data={data} playing={!!visits.length}
    play={visit => { setVisits(list => list.length ? list : [visit]); showScene(); }} />;
  return <>
    {message ? <T accessibilityLiveRegion="polite" style={s.note}>{message}</T> : null}
    {!b || !b.enabled || !b.stage ?
      <><Empty active={active} visit={visits[0]} onPlayed={finish} title={!data ? (message ? 'Stable unavailable' : 'Checking the stable…') :
        !b ? 'Meet Biscuit in the stable' : !b.enabled ? 'Raising is off' :
          detail(b,'guard').b ? 'Retirement rewards' : 'Ready for an egg'}>
        {data && <T style={s.text}>{!b ? 'Log in as ' + name + ' with your updated launcher and server running. Leave the launcher open for the first sync.'
          : !b.enabled ? 'Chocobo Raising isn’t enabled for this character in this world.' :
          detail(b,'guard').b ? 'Open Records to collect your remaining rewards before starting a new egg.' :
          detail(b,'guard').a ? 'Choose a city and an egg from ' + name + '’s inventory. Check your delivery box for the starter egg or buy one from Dabih Jajalioh in Ru’Lude Gardens.' :
          'Check your delivery box for the free egg or buy one from Dabih Jajalioh in Ru’Lude Gardens. Trade it to Hantileon in Southern San d’Oria, Zopago in Bastok Mines or Pulonono in Windurst Woods.'}</T>}
        {unpaired ? <Btn label="Go to Me" onPress={goMe} /> : <Btn label="Refresh stable" onPress={() => void sync()} />}
      </Empty>
      {b?.enabled && data && pending && <Pending bird={b} waiting={data.waiting} />}
      {data && (data.results.length || data.notes.length) > 0 ? history : null}
      {trainer}</> :
      <BirdPanel key={b.id + '-' + b.created + '-' + b.day} bird={b} data={data} active={active}
        trainer={trainer} history={history}
        visit={visits[0]} onPlayed={finish} sending={sending} offline={offline} refresh={() => void sync()}
        send={action => void sync(request(b, data.waiting, action))} />}
  </>;
}

type PanelProps = { bird: Bird; data: Stable; active: boolean; sending: boolean; offline: boolean;
  trainer?: React.ReactNode; history?: React.ReactNode;
  visit?: Visit; onPlayed?: (id: number) => void;
  send: (action: Care) => void; refresh: () => void };

function BirdPanel({ bird: b, data, active, sending, offline, send, refresh, visit, onPlayed, trainer, history }: PanelProps) {
  const [section, setTab] = useState<Tab>('care');
  const tab = section === 'trainer' && !trainer ? 'care' : section;
  const [confirm, setConfirm] = useState<Care>();
  const {waiting, now} = data;
  const due = untilReport(b, now);
  const held = detail(b,'guard').b;
  const retired = b.stage === 7 || !!held;
  const reportQueued = waiting.some(w => w.action === 'report');
  const unavailable = offline || sending || waiting.length >= 8 || waiting.some(w => w.action in SERVICES);
  const canCare = !retired && !reportQueued && due > 0 && !away(b);
  const list = conditions(b);
  const food = portions(b, waiting);
  const egg = b.stage === 1;
  const age = Math.max(0, now - b.at);
  const latest = data.results?.[data.results.length - 1];
  const lastNote = data.notes?.[data.notes.length - 1];
  const status = lastNote && (!latest || lastNote.at >= latest.at) ? {...lastNote, ok: false} : latest;
  const switchTab = (id: Tab) => { setConfirm(undefined); setTab(id); };
  const answer = confirm?.action === 'report'
    ? 'Collect all due days in the game? This applies the trainer’s results and skips those report cutscenes.'
    : 'Use one from ' + b.name + '’s in-game inventory?';
  return <>
    <Win title="" bodyStyle={s.flush} style={s.hero}>
      <View style={s.head}>
        <View style={s.flex}>
          <T style={s.title} accessibilityRole="header">{birdName(b)}</T>
          <T style={s.dim}>{LOCATIONS[b.location]}  ·  {STAGES[b.stage]}{!egg && (b.sex ? '  ·  Female' : '  ·  Male')}</T>
        </View>
        <View style={s.dayBox}><T style={s.day}>Day {b.day}</T></View>
      </View>
      <View style={s.art}>
        <StableScene stage={artStage(b.stage)} color={COLORS[b.color]} appearance={detail(b,'progress').a}
          visit={visit} onPlayed={onPlayed} active={active} />
      </View>
      <View style={s.details}>
        {!egg && <View style={s.meters}>
          <Meter name="Energy" value={b.energy} color="#71CFA2" max={100} />
          <Meter name="Fullness" value={b.hunger} color="#F4C875" />
          <Meter name="Affection" value={b.affection} color="#EF94AB" />
        </View>}
        {list.length > 0 && <T style={s.highlight}>{list.join('  ·  ')}</T>}
        <View style={[s.row, !egg && s.divide]}>
          <View style={s.flex}>
            <T style={s.bold}>{held ? 'Retirement pending' : retired ? 'Visit the trainer for retirement' : reportQueued ? 'Report requested' :
              due <= 0 ? 'Daily report ready' : 'Next report in ' + duration(due)}</T>
            <T style={s.dim}>{b.name}  ·  {offline ? 'Offline' : age < 60 ? 'Updated just now' : 'Updated ' + duration(age) + ' ago'}</T>
          </View>
          <Btn label="Refresh" disabled={sending} onPress={refresh} />
        </View>
        {tab !== 'log' && (waiting.length || status) ? <Pressable onPress={() => switchTab('log')} accessibilityRole="button"
          accessibilityHint="Open stable log" style={s.status}>
          <T style={[s.flex, s.statusText, !waiting.length && (status?.ok ? s.success : s.error)]}
            accessibilityLiveRegion="polite" numberOfLines={2}>
            {waiting.length ? (waiting[0].handed ? 'At launcher' : 'Queued') + ' · ' + label(b, waiting[0]) +
              (waiting.length > 1 ? '  +' + (waiting.length - 1) : '') : status?.text}
          </T>
          <T style={s.chevron}>›</T>
        </Pressable> : null}
      </View>
    </Win>

    <View style={s.tabs}>
      {tabs.filter(t => t.id !== 'trainer' || trainer).map(t =>
        <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{selected: tab === t.id}}
          onPress={() => switchTab(t.id)} style={({pressed})=>[s.tab, {flexGrow: Math.max(5,t.label.length)},
            tab === t.id && s.selected, pressed && {opacity: .8}]}>
          <T style={[s.tabLabel, tab === t.id && s.selectedLabel]}>{t.label}</T>
        </Pressable>)}
    </View>
    {tab === 'log' ? <>
      {!!waiting.length && <Pending waiting={waiting} bird={b} />}
      {history}
    </> : tab === 'trainer' ? trainer : <>

    {tab === 'care' && !retired && due <= 0 && !reportQueued && confirm?.action !== 'report' && <Win title="">
      <T style={s.text}>Biscuit has a report for you. Collect it here or visit the trainer in the game to watch the scenes.</T>
      <Btn style={s.top} primary disabled={unavailable || !!waiting.length} label="Review daily report" onPress={() => setConfirm(care('report'))} />
    </Win>}
    {confirm && (confirm.action === 'report' ? due <= 0 && !reportQueued : canCare) ?
      <Win title="" bodyStyle={s.pad}>
        <T style={s.heading}>{label(b, confirm)}</T>
        <T style={s.text}>{answer}</T>
        <View style={s.row}>
          <Btn label="Cancel" onPress={() => setConfirm(undefined)} />
          <Btn primary label={confirm.action === 'report' ? 'Collect report' : 'Feed one'}
            disabled={unavailable || (confirm.action === 'report' ? !!waiting.length : !food.some(f => f.id === confirm.arg))}
            onPress={() => { setConfirm(undefined); send(confirm); }} />
        </View>
      </Win> :
      <Win title="" bodyStyle={s.pad}>
        {tab === 'growth' ? <Growth bird={b} /> :
          tab === 'plan' ? <Plans bird={b} waiting={waiting} disabled={unavailable || !canCare} send={send} /> :
          !canCare ? <T style={s.text}>{held === 4 ? 'Your rewards were delivered. Open Trainer, then Records to finish saving the retirement.' :
            retired ? detail(b, 'guard').a ? 'Open Trainer, then Records to retire or collect any remaining items.' : 'Your bird is ready to retire. Speak with its trainer in the game.' :
            reportQueued ? 'The next visit will be ready when the game sends the new report.' :
            due <= 0 ? 'Collect the daily report before choosing more care.' : 'Your chocobo ran away. Check its next report.'}</T> :
          <>
            <T style={s.heading}>{egg ? 'Keep the egg company' : 'Spend time together'}</T>
            <Btn primary disabled={unavailable} label={egg ? 'Watch over the egg' : 'Watch over  ·  3–4 energy'} onPress={() => send(care('watch'))} />
            {egg ? <T style={s.dim}>Biscuit keeps the nest warm. Watching costs no energy. Food and walks unlock after hatching.</T> :
              <>
                {!sleeping(b) && <View style={s.walks}>
                  {WALKS.slice(1, Math.min(b.stage, 4)).map((name, i) =>
                    <Pressable key={name} accessibilityRole="button" accessibilityLabel={name + ', ' + COSTS[i+1] + ' energy'}
                      disabled={unavailable} accessibilityState={{disabled:unavailable}} onPress={() => send(care('walk', i+1))}
                      style={({pressed})=>[s.walk, pressed && s.pressed, unavailable && s.inactive]}>
                      <T style={s.walkName}>{name}</T>
                      <T style={s.cost}>{COSTS[i+1]} energy</T>
                    </Pressable>)}
                </View>}
                <T style={s.dim}>{sleeping(b) ? 'Sleeping. Chocotonic can wake your bird.' :
                  'Energy costs vary with weather and gear. The game checks what your bird can do.'}</T>
                <T style={s.heading}>Feed from inventory</T>
                {food.length ? food.map(f => <View style={[s.row,s.divide]} key={f.id}>
                  <SupplyIcon id={f.id} />
                  <T style={[s.text, s.flex]}>{f.name}  ×{f.count}</T>
                  <Btn label="Feed" disabled={unavailable} onPress={() => setConfirm(care('feed', f.id))} />
                </View>) : <T style={s.dim}>{b.hunger >= 224 ? 'Your chocobo is full.' :
                  'No suitable food left. Put food such as Gysahl Greens in ' + b.name + '’s inventory in the game.'}</T>}
              </>}
          </>}
      </Win>}
    </>}
  </>;
}

function Pending({bird:b, waiting}: { bird: Bird; waiting: Waiting[] }) {
  return <Pane style={s.pad}>
      <T style={s.heading} accessibilityLiveRegion="polite">Waiting for the game · {waiting.length}</T>
      {waiting.map(w => <View style={s.row} key={w.id}>
        <T style={[s.text, s.flex]}>{label(b, w)}</T><T style={s.dim}>{w.handed ? 'At launcher' : 'Queued'}</T>
      </View>)}
      <T style={s.dim}>Log in as {b.name} with the launcher open. The game checks each request before applying it.</T>
    </Pane>;
}

function Meter({ name, value, color, max = 255 }: { name: string; value: number; color: string; max?: number }) {
  return <View style={s.flex} accessible accessibilityLabel={name + ' ' + value + ' of ' + max}>
    <T style={s.meterLabel}>{name}</T>
    <View style={s.track}>
      <View style={[s.fill, {backgroundColor: color, width: `${100 * value / max}%`}]}><View style={s.shine} /></View>
    </View>
    <T style={s.dim}><T style={[s.value, {color: C.name === 'aero' ? C.ink : color}]}>{value}</T> / {max}</T>
  </View>;
}

function Growth({ bird: b }: { bird: Bird }) {
  const talents = [ABILITIES[b.ability1], ABILITIES[b.ability2]].filter(Boolean);
  const appearance = detail(b,'progress').a;
  const traits = ['Large talons','Full tail','Large beak'].filter((_,i) => appearance & (1 << i));
  return <>
    <View style={s.lineup}>
      {['Egg', 'Chick', 'Young', 'Adult'].map((name, i) => {
        const current = i + 1 === Math.min(b.stage, 4);
        return <View key={name} style={[s.flex, s.age, current && s.now]} accessible
          accessibilityLabel={STAGES[i + 1] + (current ? ', current stage' : '')}>
          <StagePortrait stage={artStage(i + 1)} color={b.stage < 3 ? 0 : b.color} appearance={appearance} />
          <T style={[s.caption, current && s.current]}>{name}</T>
        </View>;
      })}
    </View>
    <T style={s.heading}>{b.stage === 1 ? 'Incubating' : (b.stage >= 3 ? COLORS[b.color] + '  ·  ' : '') + PERSONALITIES[b.personality]}</T>
    {b.stage >= 4 && !!traits.length && <T style={s.text}>{traits.join('  ·  ')}</T>}
    {b.stage !== 1 && <>
      <View style={s.meters}><Meter name="Strength" value={b.strength} color="#EC9B7F" /><Meter name="Endurance" value={b.endurance} color="#85D4AE" /></View>
      <View style={s.meters}><Meter name="Discernment" value={b.discernment} color="#92BAEE" /><Meter name="Receptivity" value={b.receptivity} color="#C99BE9" /></View>
      <T style={s.text}>{talents.length ? talents.join('  ·  ') : 'No abilities learned yet.'}</T>
    </>}
    <T style={s.dim}>One raising day lasts {duration(b.dayLength)} in this world. Check the daily report for changes.</T>
  </>;
}

function Plans({ bird: b, waiting, send, disabled }: {
  bird: Bird; waiting: Waiting[]; send: (action: Care) => void; disabled: boolean;
}) {
  const [slot, edit] = useState(-1);
  const [plan, choose] = useState(0);
  const [days, length] = useState(1);
  const locked = (i: number) => waiting.some(w => w.action === 'plan' && w.slot === i);
  return <>
    <T style={s.heading}>Today · {PLANS[b.lockedPlan]}</T>
    <T style={s.dim}>Today’s plan is set. The trainer works through these four slots in order, starting tomorrow.</T>
    {slot < 0 ? schedule(b.carePlan).map((item, i) => <View key={i} style={s.row}>
      <T style={s.index}>{i + 1}</T>
      <View style={s.flex}><T style={s.bold}>{PLANS[item.plan]}</T><T style={s.dim}>{item.days} {item.days === 1 ? 'day' : 'days'}</T></View>
      <Btn label={locked(i) ? 'Queued' : 'Edit'} disabled={disabled || locked(i)}
        onPress={() => { edit(i); choose(item.plan); length(item.days); }} />
    </View>) : <>
      <T style={s.bold}>Slot {slot + 1} · {FOCUS[plan]}</T>
      <View style={s.row}>{plansFor(b.stage).map((p, i) => <Btn key={i} label={p} small wrap active={plan === i} onPress={() => choose(i)} />)}</View>
      <T style={s.bold}>Raising days</T>
      <View style={s.row}>{[1,2,3,4,5,6,7].map(n => <Btn key={n} label={String(n)} active={days === n} small style={s.number} onPress={() => length(n)} />)}</View>
      <View style={s.row}>
        <Btn label="Cancel" onPress={() => edit(-1)} />
        <Btn label="Queue plan" primary disabled={disabled || locked(slot)} onPress={() => { send(care('plan', plan, slot, days)); edit(-1); }} />
      </View>
    </>}
  </>;
}

function History({ data, playing, play }: { data: Stable; playing: boolean; play: (v: Visit) => void }) {
  const [open, expand] = useState(false);
  const items = [...data.results, ...data.notes.map((n, i) => ({...n, ok: false, id: -1-i}))]
    .sort((a, b) => b.at - a.at || b.id - a.id);
  if (!items.length) return <Win title="" bodyStyle={s.pad}>
    <T style={s.heading}>Stable log</T>
    <T style={s.dim}>Confirmed visits and trainer messages will appear here.</T>
  </Win>;
  return <Pane style={s.pad}>
    <View style={s.row}>
      <T style={[s.heading, s.flex]}>Stable log</T>
      {items.length > 1 && <Btn label={open ? 'Latest' : 'Show all'} small onPress={() => expand(!open)} />}
    </View>
    {items.slice(0, open ? items.length : 1).map(r => {
      const visit = replay(r, data.char);
      return <View key={r.id} style={s.divide}>
        <T style={s.dim}>{new Date(r.at * 1000).toLocaleString()}</T>
        <T accessibilityLiveRegion="polite" style={[s.text, !r.ok && s.error]}>{r.text}</T>
        {visit && <Btn style={s.top} label={visit.action === 'feed' ? 'Replay feeding' : visit.action === 'walk' ? 'Replay walk' :
          visit.action === 'buy' ? 'Replay delivery' : 'Replay visit'}
          disabled={playing} onPress={() => play(visit)} />}
      </View>;
    })}
  </Pane>;
}

const s = StyleSheet.create({
  scroll: { flex: 1 },
  page: { width: '100%', alignSelf: 'center', maxWidth: 560, padding: 10, gap: 9, paddingBottom: 36 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
  flex: { flex: 1, minWidth: 0 },
  flush: { padding: 0 },
  hero: { borderColor: C.name === 'dark' ? '#79664B' : C.heroEdge },
  art: { marginHorizontal: 6, borderRadius: 9, overflow: 'hidden', borderWidth: 1, borderColor: C.name === 'dark' ? '#A7844A' : C.heroEdge },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 10, gap: 8 },
  pad: { padding: 13, gap: 10 },
  details: { paddingHorizontal: 13, paddingVertical: 10, gap: 8 },
  title: { fontFamily: C.titleFont, color: C.accent, fontSize: 22 },
  dayBox: { backgroundColor: C.gilBg, borderColor: C.name === 'dark' ? '#8C724F' : C.gilEdge,
    borderWidth: 1, borderRadius: 7, paddingHorizontal: 10, paddingVertical: 5 },
  day: { color: C.gilText, fontFamily: F.bold, fontSize: 16 },
  meters: { flexDirection: 'row', gap: 11 },
  meterLabel: { fontSize: 14, fontFamily: F.semi },
  value: { fontSize: 14, fontFamily: F.bold, fontVariant: ['tabular-nums'] },
  track: { backgroundColor: C.meterBg, height: 8, borderRadius: 3, overflow: 'hidden', marginVertical: 4 },
  fill: { height: 8, borderRadius: 3, overflow: 'hidden' },
  shine: { height: 2, backgroundColor: 'rgba(255,255,255,0.22)' },
  divide: { borderTopWidth: 1, borderTopColor: C.rowLine, paddingTop: 8 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, minHeight: 38,
    paddingVertical: 6, backgroundColor: C.paneBg, borderRadius: 7 },
  statusText: { fontSize: 14, lineHeight: 19, color: C.accent, fontFamily: F.semi },
  success: { color: C.name === 'aero' ? C.ink : '#83DFBD' },
  chevron: { fontSize: 20, color: C.dim },
  tabs: { flexDirection: 'row', gap: 3, backgroundColor: C.winBg, borderRadius: 9, padding: 3, borderWidth: 1, borderColor: C.paneEdge },
  tab: { minHeight: 40, flexBasis: 0, justifyContent: 'center', alignItems: 'center', paddingVertical: 4, borderRadius: 6 },
  tabLabel: { textAlign: 'center', fontSize: 13.5, fontFamily: F.semi, color: C.ink },
  selected: { backgroundColor: C.chipOn },
  selectedLabel: { color: C.chipOnText, fontFamily: F.bold },
  lineup: { flexDirection: 'row', gap: 4 },
  age: { padding: 3, borderRadius: 7, borderWidth: 1, borderColor: C.rowLine, backgroundColor: C.paneBg },
  now: { borderColor: C.accent, backgroundColor: C.noteBg },
  caption: { fontSize: 13, color: C.dim, textAlign: 'center', fontFamily: F.semi, paddingVertical: 3 },
  current: { color: C.accent, fontFamily: F.bold },
  heading: { fontFamily: F.bold, color: C.accent, fontSize: 17 },
  bold: { fontFamily: F.semi, fontSize: 15 },
  text: { fontSize: 15, lineHeight: 21 },
  dim: { color: C.dim, fontSize: 13, lineHeight: 18 },
  highlight: { fontFamily: F.semi, fontSize: 15, color: C.link },
  note: { color: C.noteText, backgroundColor: C.noteBg, fontSize: 14, padding: 10, borderRadius: 8 },
  error: { color: C.err },
  walks: { flexDirection:'row', gap: 6 },
  walk: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 8,
    backgroundColor: C.name === 'dark' ? '#1B3651' : C.chipBg, borderColor: C.btnBorder, gap: 2, minHeight: 55, paddingVertical: 6 },
  walkName: { fontSize: 14, color: C.accent, fontFamily: F.semi, textAlign:'center' },
  cost: { fontSize: 12.5, color: C.name === 'dark' ? '#C4D8EE' : C.dim, textAlign: 'center' },
  pressed: { backgroundColor: C.rowPressed },
  inactive: { opacity: .55 },
  top: { marginTop: 10 },
  number: { minWidth: 30, flexGrow: 1 },
  index: { color: C.accent, fontSize: 18, fontFamily: F.bold, width: 22 },
});
