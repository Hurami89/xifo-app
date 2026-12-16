// WEATHER (Play tab): the Mog Weather Network. A Moogle weathercaster in a bow tie stands by a pixel TV map of
// Vana'diel, points his wand at the places one by one and reads out the odds, with a ticker running underneath. Below
// the broadcast: the 5-day forecast for any place, and a Weather Hunt (where is Thunder likeliest in the next days).
// The odds are the server's own: every zone's 2160-day weather pattern from sql/zone_weather.sql (src/weather/data.ts)
// and the way the server rolls it (src/weather/engine.ts). The game rolls the dice, the Moogle only reads them.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { F, T, Win } from './ui';
import { TH } from './theme';
import { getJSON, setJSON } from './store';
import {
  Chance, DAY_ELEMENT, DAY_MS, DAYS, ELEMENT_COLORS, ELEMENTS, WX_NAME, WxZone, ZONES, dayStartMs, elementOf, hunt, isDouble, oddsAt, oddsFor,
  moonOf, vanaClock, zoneById,
} from './weather/engine';
import { ICON, INSET, MAP_H, MAP_W, MOG_FRAMES, MOG_H, MOG_W, PICS, STATIONS } from './weather/art';

const PIXEL = 'Pixel';
const PIXEL_B = 'Pixel-Bold';
const AREAS = [...new Set(ZONES.map((z) => z.area))];
const MOG_AT = { x: 260, y: 161 }; // feet, on the map grid
const MOG_SCALE = 0.78;
const TYPE_MS = 55; // ms per letter as the Moogle talks (was 28)
const READ_MS = 45; // extra ms per letter the finished line stays up to be read
const native = Platform.OS !== 'web';

// --------------------------------------------------------------------------- what the Moogle says
const QUIPS: Record<number, string[]> = {
  [-1]: ['Lovely day for an adventure, kupo!', 'Perfect weather for a nap in the Mog House, kupo.', 'Nothing to report but good vibes, kupo!'],
  0: ['Pack a cold drink, kupo!', 'Fire elementals love this, kupo... stay back!', 'Even my pompom is sweating, kupo.'],
  1: ["Don't forget your umbrella, kupo!", 'Water elementals are out splashing, kupo.', 'My fur is going to frizz, kupo...'],
  2: ['Cover your eyes, kupo!', 'Earth elementals are stirring up the dust, kupo.', 'Sand in my pompom AGAIN, kupo.'],
  3: ['Hold on to your hat, kupo!', 'Air elementals are riding the breeze, kupo.', 'Good thing my wings are tiny, kupo!'],
  4: ['Bundle up, kupo!', 'Ice elementals are out, kupo. Brrr!', 'Snow day! No missions today, kupo.'],
  5: ['Stay away from tall trees, kupo!', 'Thunder elementals are crackling, kupo.', 'My antenna is picking up EVERYTHING, kupo!'],
  6: ['Ooh, pretty lights, kupo!', 'Light elementals are glowing, kupo.', 'Sunglasses recommended, kupo!'],
  7: ['Spooky, kupo...', 'Dark elementals are lurking, kupo.', 'Keep a lantern handy, kupo!'],
};
const INTROS = ["Goood evening, Vana'diel! Mog here with your weather, kupo!", "Kupo kupo! It's time for the Mog Weather Network!",
  "This is Mog, live from the weather tower in Jeuno, kupo!"];
const OUTROS = ['And that is your weather. Back to you in the Mog House, kupo!', 'Stay safe out there, adventurers. Kupo!',
  'Remember: the odds are the odds, kupo. Even moogles get rained on.'];
const pick = <T,>(a: T[], seed: number) => a[Math.abs(seed) % a.length];

/** A line about one place today: the likeliest weather, its odds, a quip. */
function report(z: WxZone, dayNo: number, hour: number, seed: number): string {
  const o = oddsAt(z, dayNo, hour);
  const top = o[0];
  const el = elementOf(top.wx);
  const pct = top.pct >= 100 ? 'all day' : `${top.pct}% chance`;
  let s = `${z.name}: ${WX_NAME[top.wx].toLowerCase()}, ${pct}.`;
  const wild = o.find((c) => elementOf(c.wx) >= 0 && c !== top);
  if (wild && el < 0) {
    s += ` But watch for ${WX_NAME[wild.wx].toLowerCase()} (${wild.pct}%)!`;
    return `${s} ${pick(QUIPS[elementOf(wild.wx)], seed)}`;
  }
  return `${s} ${pick(QUIPS[el] || QUIPS[-1], seed)}`;
}

/** The ticker: the strongest element weather in the next days, the day's element, the fog rule. */
function tickerText(dayNo: number, hour: number): string {
  const bits: string[] = [];
  bits.push(`TODAY IS ${DAYS[dayNo % 8].toUpperCase()}`);
  const next = (dayNo + 1) % 8;
  bits.push(`TOMORROW: ${DAYS[next].toUpperCase()}`);
  { const m = moonOf(dayNo); bits.push(`MOON: ${m.name.toUpperCase()} ${m.pct}%`); }
  for (let el = 0; el < 8; el++) {
    const h = hunt(el, dayNo, 1).sort((a, b) => b.pct - a.pct)[0];
    if (h) bits.push(`${WX_NAME[h.wx].toUpperCase()} ${h.pct}% IN ${h.zone.name.toUpperCase()}`);
  }
  if (hour < 7) bits.push('MORNING FOG OUTSIDE TOWNS UNTIL 7:00');
  bits.push('MOG WEATHER NETWORK: WE RE-ROLL EVERY FEW MINUTES, KUPO');
  return bits.join('   *   ') + '   *   ';
}

// --------------------------------------------------------------------------- pixel pieces
/** One frame of a sprite sheet, drawn at P screen pixels per grid pixel. */
function Frame({ src, fw, fh, col, row, cols, rows, x, y, P: P0, scale = 1 }: {
  src: any; fw: number; fh: number; col: number; row: number; cols: number; rows: number; x: number; y: number; P: number; scale?: number;
}) {
  const P = P0 * scale;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: Math.round(x * P0), top: Math.round(y * P0), width: fw * P, height: fh * P, overflow: 'hidden' }}>
      <Image source={src} resizeMode="stretch" style={[{ position: 'absolute', left: -col * fw * P, top: -row * fh * P, width: cols * fw * P,
        height: rows * fh * P }, st.crisp as any]} />
    </View>
  );
}

/** A weather icon (12x12 grid) at a size (screen pixels), animated with the shared beat. */
export function WxIcon({ wx, size, beat }: { wx: number; size: number; beat: number }) {
  const P = size / ICON;
  return (
    <View style={{ width: size, height: size }}>
      <Frame src={PICS.icons} fw={ICON} fh={ICON} col={beat % 2} row={wx} cols={2} rows={20} x={0} y={0} P={P} />
    </View>
  );
}

function useBeat(ms: number) {
  const [b, setB] = useState(0);
  useEffect(() => { const t = setInterval(() => setB((v) => v + 1), ms); return () => clearInterval(t); }, [ms]);
  return b;
}

function Ticker({ text, height }: { text: string; height: number }) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!w) return;
    x.setValue(0);
    const a = Animated.loop(Animated.timing(x, { toValue: -w, duration: w * 22, easing: Easing.linear, useNativeDriver: native }));
    a.start();
    return () => a.stop();
  }, [w, text]);
  return (
    <View style={[st.ticker, { height }]}>
      <View style={st.tickerTag}><Text style={[st.tickerTagText, { fontSize: height * 0.55 }]}>KUPO NEWS</Text></View>
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 40000, flexDirection: 'row', transform: [{ translateX: x }] }}>
          <Text onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[st.tickerText, { fontSize: height * 0.55, lineHeight: height }]}>{text}</Text>
          <Text style={[st.tickerText, { fontSize: height * 0.55, lineHeight: height }]}>{text}</Text>
        </Animated.View>
      </View>
    </View>
  );
}

// --------------------------------------------------------------------------- the broadcast
type Beat = { kind: 'intro' | 'station' | 'outro'; station?: number; text: string };

function Broadcast({ active, onPick, focus }: { active: boolean; onPick: (zone: number) => void; focus: number }) {
  const [box, setBox] = useState(0);
  const P = box / MAP_W;
  const beat = useBeat(450);
  const talkBeat = useBeat(170);
  const [clock, setClock] = useState(vanaClock());
  useEffect(() => { const t = setInterval(() => setClock(vanaClock()), 2400); return () => clearInterval(t); }, []);

  // the running order: hello, eight places, goodbye; a new order each loop
  const [loop, setLoop] = useState(0);
  const show = useMemo<Beat[]>(() => {
    const seed = clock.dayNo * 7 + loop * 13;
    const order = STATIONS.map((_, i) => i).sort((a, b) => ((a * 37 + seed) % 19) - ((b * 37 + seed) % 19)).slice(0, 8);
    return [
      { kind: 'intro', text: pick(INTROS, seed) },
      ...order.map((i, n) => ({ kind: 'station' as const, station: i, text: report(zoneById(STATIONS[i].zone), clock.dayNo, clock.hour, seed + n) })),
      { kind: 'outro', text: pick(OUTROS, seed) },
    ];
  }, [loop, clock.dayNo]);
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState(0);
  const [jump, setJump] = useState<Beat | null>(null);
  const cur = jump || show[step % show.length];

  // next segment once the line is read (and a moment to look at it); paused while the tab is hidden
  useEffect(() => {
    if (!active) return;
    setTyped(0);
    // (2026-12-07, Akiraheaven: "goes too fast to read") slower typing, and the whole line stays up long enough to read
    const typer = setInterval(() => setTyped((n) => (n >= cur.text.length ? n : n + 1)), TYPE_MS);
    const next = setTimeout(() => {
      if (jump) { setJump(null); return; }
      if (step + 1 >= show.length) { setLoop((l) => l + 1); setStep(0); } else setStep(step + 1);
    }, Math.max(6000, cur.text.length * (TYPE_MS + READ_MS) + 2500));
    return () => { clearInterval(typer); clearTimeout(next); };
  }, [step, loop, jump, active]);

  // tapping a place on the map: the Moogle reports it right away
  const tap = (i: number) => {
    const s = STATIONS[i];
    onPick(s.zone);
    setJump({ kind: 'station', station: i, text: report(zoneById(s.zone), clock.dayNo, clock.hour, Date.now() % 97) });
  };

  const talking = typed < cur.text.length;
  const pointing = cur.kind === 'station';
  const frame = cur.kind === 'outro' && !talking ? 'cheer'
    : pointing ? (talking && talkBeat % 2 ? 'point1' : 'point0')
    : talking ? (talkBeat % 2 ? 'talk1' : 'talk0') : (beat % 2 ? 'idle1' : 'idle0');
  const hi = cur.station != null ? STATIONS[cur.station] : null;
  const night = clock.hour >= 20 || clock.hour < 4 ? 'rgba(6,10,50,0.42)' : clock.hour >= 17 ? 'rgba(120,40,110,0.18)' : clock.hour < 6 ? 'rgba(80,60,150,0.2)' : null;
  const capH = 66; // three lines, so the broadcast doesn't jump as lines change

  return (
    <View style={st.tv}>
      <View style={[st.tvTop, box < 360 && { gap: 5, paddingHorizontal: 5 }]}>
        <View style={st.live}><View style={[st.liveDot, { opacity: beat % 2 ? 1 : 0.35 }]} /><Text style={st.liveText}>LIVE</Text></View>
        <Text style={[st.tvTitle, box < 360 && { fontSize: 12, letterSpacing: 0 }]}>MOG WEATHER NETWORK</Text>
        <Text style={[st.tvClock, { color: ELEMENT_COLORS[DAY_ELEMENT[clock.weekday]] }]}>
          {DAYS[clock.weekday]} {String(clock.hour).padStart(2, '0')}:{String(clock.minute).padStart(2, '0')}
        </Text>
      </View>
      <View style={{ width: '100%', aspectRatio: MAP_W / MAP_H }} onLayout={(e: LayoutChangeEvent) => setBox(e.nativeEvent.layout.width)}>
        {P > 0 && (
          <>
            <Image source={PICS.map} resizeMode="stretch" style={[{ position: 'absolute', left: 0, top: 0, width: box, height: box * MAP_H / MAP_W }, st.crisp as any]} />
            {night ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: night }]} /> : null}
            <Text pointerEvents="none" style={[st.inset, { right: (MAP_W - INSET.x1) * P, top: (INSET.y1 + 2) * P, fontSize: Math.max(9, Math.min(13, 7.6 * P)) }]}>
              AHT URHGAN
            </Text>
            {STATIONS.map((s, i) => {
              const z = zoneById(s.zone);
              const top = oddsAt(z, clock.dayNo, clock.hour)[0];
              const on = hi === s;
              const mine = focus === s.zone;
              const k = on ? 19 : 15;
              return (
                <Pressable key={s.key} onPress={() => tap(i)} accessibilityRole="button" accessibilityLabel={`${z.name}: ${WX_NAME[top.wx]}`}
                  {...(WEB ? { 'aria-pressed': mine } : { accessibilityState: { selected: mine } })}
                  hitSlop={4} style={{ position: 'absolute', left: (s.x - k / 2) * P, top: (s.y - k / 2) * P, width: k * P, height: k * P }}>
                  {on ? <View style={[st.ring, { borderWidth: Math.max(1.5, P * 1.2), borderRadius: k * P }]} /> : null}
                  {mine && !on ? <View style={[st.mine, { borderRadius: k * P }]} /> : null}
                  <WxIcon wx={top.wx} size={k * P} beat={beat + i} />
                </Pressable>
              );
            })}
            {/* Keep the name over open water between Altepa and Yuhtunga, clear of all stations. */}
            {hi ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 62 * P, width: 136 * P, bottom: 4 * P, alignItems: 'center' }}>
                <View style={st.tag}>
                  <Text style={[st.tagText, { fontSize: Math.max(10, Math.min(15, 8.5 * P)) }]}>{zoneById(hi.zone).name.toUpperCase()}</Text>
                </View>
              </View>
            ) : null}
            <Frame src={PICS.moogle} fw={MOG_W} fh={MOG_H} col={MOG_FRAMES.indexOf(frame as any)} row={0} cols={MOG_FRAMES.length} rows={1}
              x={MOG_AT.x - (MOG_W * MOG_SCALE) / 2} y={MOG_AT.y - MOG_H * MOG_SCALE} P={P} scale={MOG_SCALE} />
          </>
        )}
      </View>
      <View style={[st.caption, { minHeight: capH }]}>
        <Text style={st.capName}>MOG:</Text>
        <Text style={st.capText}>{cur.text.slice(0, typed)}{talking && beat % 2 ? '_' : ''}</Text>
      </View>
      <Ticker text={tickerText(clock.dayNo, clock.hour)} height={20} />
    </View>
  );
}

// --------------------------------------------------------------------------- forecast and hunt
const WEB = Platform.OS === 'web';
const when = (ms: number) => {
  const m = Math.round((ms - Date.now()) / 60000);
  if (m <= 0) return 'now';
  return m < 60 ? `in ${m}m` : `in ${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

function Odds({ list, beat }: { list: Chance[]; beat: number }) {
  return (
    <View style={{ gap: 3 }}>
      {list.map((c) => (
        <View key={c.wx} style={st.oddRow}>
          <WxIcon wx={c.wx} size={18} beat={beat} />
          <T style={[st.oddText, elementOf(c.wx) >= 0 && { color: ELEMENT_COLORS[elementOf(c.wx)] }]} numberOfLines={1}>{WX_NAME[c.wx]}</T>
          <T style={st.oddPct}>{c.pct}%</T>
        </View>
      ))}
    </View>
  );
}

function Forecast({ zone, setZone }: { zone: number; setZone: (z: number) => void }) {
  const z = zoneById(zone);
  const [area, setArea] = useState(z.area);
  useEffect(() => setArea(zoneById(zone).area), [zone]);
  const beat = useBeat(600);
  const c = vanaClock();
  const days = [0, 1, 2, 3, 4].map((d) => c.dayNo + d);
  return (
    <Win title={`5-day forecast: ${z.name}`}>
      {/* (2026-12-14, Minx: "too narrow and cut off" in the browser) a mouse can't swipe a sideways row, so on the web
          the areas and the days wrap onto more lines instead */}
      <ScrollView horizontal={!WEB} showsHorizontalScrollIndicator={false} contentContainerStyle={[st.chips, WEB && { flexWrap: 'wrap' }]}>
        {AREAS.map((a) => (
          <Pressable key={a} onPress={() => setArea(a)} style={[st.chip, a === area && st.chipOn]} accessibilityRole="button" accessibilityLabel={a}>
            <Text style={[st.chipText, a === area && st.chipTextOn]}>{a}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={[st.chips, { flexWrap: 'wrap', paddingTop: 0 }]}>
        {ZONES.filter((x) => x.area === area).map((x) => (
          <Pressable key={x.id} onPress={() => setZone(x.id)} style={[st.chip, st.chipSmall, x.id === zone && st.chipOn]} accessibilityRole="button"
            accessibilityLabel={x.name}>
            <Text style={[st.chipText, st.chipTextSmall, x.id === zone && st.chipTextOn]}>{x.name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={st.now}>
        <WxIcon wx={oddsAt(z, c.dayNo, c.hour)[0].wx} size={48} beat={beat} />
        <View style={{ flex: 1 }}>
          <T style={st.nowHead}>Right now ({String(c.hour).padStart(2, '0')}:00)</T>
          <Odds list={oddsAt(z, c.dayNo, c.hour)} beat={beat} />
          {!z.town && c.hour < 7 ? <T style={st.small}>Morning fog until 7:00 outside towns.</T> : null}
          {(() => { const m = moonOf(c.dayNo); return <T style={st.small}>Moon: {m.name} ({m.pct}%{m.name === 'New Moon' || m.name === 'Full Moon' ? '' : m.waxing ? ', waxing' : ', waning'}). New and Full Moon bite faster when fishing.</T>; })()}
        </View>
      </View>
      <ScrollView horizontal={!WEB} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, paddingTop: 8, ...(WEB ? { flexDirection: 'row', flexWrap: 'wrap' } : {}) }}>
        {days.map((d, i) => {
          const o = oddsFor(z, d);
          const wd = ((d % 8) + 8) % 8;
          return (
            <View key={d} style={st.day}>
              <Text style={[st.dayName, { color: ELEMENT_COLORS[DAY_ELEMENT[wd]] }]}>{i === 0 ? 'Today' : DAYS[wd]}</Text>
              <T style={st.small}>{i === 0 ? DAYS[wd] : when(dayStartMs(d))}</T>
              <View style={{ alignItems: 'center', paddingVertical: 6 }}><WxIcon wx={o[0].wx} size={36} beat={beat + i} /></View>
              <T style={st.dayTop} numberOfLines={1}>{WX_NAME[o[0].wx]}</T>
              <View style={st.dayOdds}>
                {o.map((c) => (
                  <View key={c.wx} style={st.dayOdd}>
                    <WxIcon wx={c.wx} size={16} beat={beat + i} />
                    <Text style={[st.dayPct, elementOf(c.wx) >= 0 && { color: ELEMENT_COLORS[elementOf(c.wx)] }]}>{c.pct}%</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </Win>
  );
}

function Hunt({ goZone }: { goZone: (z: number) => void }) {
  const [el, setEl] = useState(5);
  const [dbl, setDbl] = useState(false);
  const beat = useBeat(600);
  const c = vanaClock();
  const list = useMemo(() => hunt(el, c.dayNo, 4, dbl).sort((a, b) => b.pct - a.pct || a.day - b.day).slice(0, 8), [el, dbl, c.dayNo]);
  return (
    <Win title="Weather hunt">
      <T style={st.small}>Elementals come out in their weather, and elemental magic gets a boost from it. Pick an element to see where it's likeliest
        in the next 4 Vana'diel days.</T>
      <View style={[st.chips, { flexWrap: 'wrap' }]}>
        {ELEMENTS.map((name, i) => (
          <Pressable key={name} onPress={() => setEl(i)} style={[st.chip, st.chipSmall, i === el && { backgroundColor: ELEMENT_COLORS[i], borderColor: '#000' }]}
            accessibilityRole="button" accessibilityLabel={name}>
            <Text style={[st.chipText, st.chipTextSmall, i === el && { color: '#10121C' }]}>{name}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => setDbl((v) => !v)} style={[st.chip, st.chipSmall, dbl && st.chipOn]} accessibilityRole="button" accessibilityLabel="Double weather only">
          <Text style={[st.chipText, st.chipTextSmall, dbl && st.chipTextOn]}>Double only</Text>
        </Pressable>
      </View>
      {list.length ? list.map((h, i) => (
        <Pressable key={`${h.zone.id}-${h.day}-${h.wx}`} onPress={() => goZone(h.zone.id)} style={[st.huntRow, i > 0 && { borderTopWidth: 1 }]}
          accessibilityRole="button" accessibilityLabel={`${h.zone.name}, ${WX_NAME[h.wx]} ${h.pct}%`}>
          <WxIcon wx={h.wx} size={26} beat={beat + i} />
          <View style={{ flex: 1 }}>
            <T style={st.huntZone} numberOfLines={1}>{h.zone.name}</T>
            <T style={st.small}>{WX_NAME[h.wx]}{isDouble(h.wx) ? ' (double)' : ''} · {h.day === c.dayNo ? 'today' : `${DAYS[h.day % 8]}, ${when(dayStartMs(h.day))}`}</T>
          </View>
          <Text style={[st.huntPct, { color: ELEMENT_COLORS[el] }]}>{h.pct}%</Text>
        </Pressable>
      )) : <T style={[st.small, { paddingVertical: 8 }]}>No {ELEMENTS[el].toLowerCase()} weather in the next 4 days, kupo. Try another element!</T>}
    </Win>
  );
}

export default function WeatherScreen({ active }: { active: boolean }) {
  const [zone, setZoneRaw] = useState(238);
  const scroll = useRef<any>(null);
  useEffect(() => { getJSON<number>('wx.zone', 238).then((z) => { if (ZONES.some((x) => x.id === z)) setZoneRaw(z); }); }, []);
  const setZone = (z: number) => { setZoneRaw(z); setJSON('wx.zone', z); };
  const [fy, setFy] = useState(0);
  return (
    <ScrollView ref={scroll} contentContainerStyle={st.page}>
      <Broadcast active={active} focus={zone} onPick={setZone} />
      <View onLayout={(e) => setFy(e.nativeEvent.layout.y)}>
        <Forecast zone={zone} setZone={setZone} />
      </View>
      <Hunt goZone={(z) => { setZone(z); scroll.current?.scrollTo({ y: fy, animated: true }); }} />
      <T style={[st.small, st.foot]}>
        How the odds work: each place has a weather pattern that repeats every 2160 Vana'diel days. Every few minutes the server rolls
        the day's weather: 50% the usual, 35% the common one, 15% the rare one. One Vana'diel day is 57.6 minutes here on Earth. Mog only
        reads the dice, kupo!
      </T>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { padding: 10, gap: 10, paddingBottom: 24 },
  crisp: Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as any) : {},
  tv: { backgroundColor: '#14121E', borderRadius: 10, borderWidth: 3, borderColor: '#3A3550', overflow: 'hidden' },
  tvTop: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, minHeight: 28, backgroundColor: '#24203A', borderBottomWidth: 2, borderBottomColor: '#E8323A' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#B01822', paddingHorizontal: 5, borderRadius: 2, height: 16 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  liveText: { fontFamily: PIXEL_B, fontSize: 11, color: '#FFFFFF', lineHeight: 14 },
  tvTitle: { flex: 1, fontFamily: PIXEL_B, fontSize: 14, color: '#FFE36A', letterSpacing: 0.5 },
  tvClock: { fontFamily: PIXEL, fontSize: 12 },
  inset: { position: 'absolute', fontFamily: PIXEL_B, color: '#F2E3A6', backgroundColor: '#101832', borderRadius: 2, paddingHorizontal: 3, paddingVertical: 1 },
  ring: { position: 'absolute', left: -3, top: -3, right: -3, bottom: -3, borderColor: '#FFE36A', backgroundColor: '#101832' },
  mine: { position: 'absolute', left: -2, top: -2, right: -2, bottom: -2, backgroundColor: 'rgba(255,255,255,0.28)' },
  tag: { maxWidth: '100%', paddingHorizontal: 4, paddingVertical: 1, backgroundColor: '#101832', borderWidth: 1, borderColor: '#FFE36A', borderRadius: 2 },
  tagText: { fontFamily: PIXEL_B, color: '#FFFFFF', textAlign: 'center' },
  caption: { flexDirection: 'row', gap: 6, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: '#1E3A8C', borderTopWidth: 2, borderTopColor: '#FFE36A' },
  capName: { fontFamily: PIXEL_B, fontSize: 14, color: '#FFE36A', lineHeight: 18 },
  capText: { flex: 1, fontFamily: PIXEL, fontSize: 14, color: '#FFFFFF', lineHeight: 18 },
  ticker: { flexDirection: 'row', backgroundColor: '#FFE36A' },
  tickerTag: { backgroundColor: '#E8323A', paddingHorizontal: 6, justifyContent: 'center' },
  tickerTagText: { fontFamily: PIXEL_B, color: '#FFFFFF' },
  tickerText: { fontFamily: PIXEL_B, color: '#14121E', flexShrink: 0, ...(Platform.OS === 'web' ? ({ whiteSpace: 'pre' } as any) : {}) },
  chips: { flexDirection: 'row', gap: 6, paddingVertical: 6 },
  chip: { borderWidth: 1, borderColor: TH.chipEdge, backgroundColor: TH.chipBg, borderRadius: 14, paddingHorizontal: 11, minHeight: 30, justifyContent: 'center' },
  chipSmall: { paddingHorizontal: 9, minHeight: 28 },
  chipOn: { backgroundColor: TH.chipOn, borderColor: TH.chipOnEdge },
  chipText: { fontFamily: F.semi, fontSize: 14, color: TH.chipText },
  chipTextSmall: { fontSize: 13 },
  chipTextOn: { color: TH.chipOnText },
  now: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingTop: 6 },
  nowHead: { fontFamily: F.bold, fontSize: 14, marginBottom: 3 },
  oddRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  oddText: { flex: 1, fontSize: 13.5 },
  oddPct: { fontFamily: F.bold, fontSize: 13.5 },
  dayTop: { fontFamily: F.semi, fontSize: 13.5, textAlign: 'center' },
  dayOdds: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 4 },
  dayOdd: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  dayPct: { fontFamily: PIXEL_B, fontSize: 12, color: TH.ink },
  day: { width: 104, padding: 8, borderRadius: 8, backgroundColor: TH.paneBg, borderWidth: 1, borderColor: TH.line },
  dayName: { fontFamily: PIXEL_B, fontSize: 13 },
  small: { fontSize: 12.5, color: TH.dim, lineHeight: 17 },
  huntRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderTopColor: TH.rowLine },
  huntZone: { fontFamily: F.semi, fontSize: 14.5 },
  huntPct: { fontFamily: PIXEL_B, fontSize: 18 },
  foot: { paddingHorizontal: 4 },
});
