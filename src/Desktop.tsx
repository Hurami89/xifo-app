// Five persistent tools share the roster. VanaSync expands over them without remounting the active tool.
import React, { useEffect, useState } from 'react';
import { BackHandler, ImageBackground, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ChatScreen from './ChatScreen';
import WikiScreen from './WikiScreen';
import WorldScreen from './WorldScreen';
import NewsScreen from './NewsScreen';
import MeScreen from './MeScreen';
import FishScreen from './FishScreen';
import CraftScreen from './CraftScreen';
import VenturesScreen from './VenturesScreen';
import WeatherScreen from './WeatherScreen';
import TetraScreen from './TetraScreen';
import PlayHub, { Game, GAMES } from './PlayHub';
import MarketScreen, { Side, SIDES } from './MarketScreen';
import SinceAway from './SinceAway';
import CrystalBoyScreen from './CrystalBoyScreen';
import { GambitsPage } from './GambitsScreen';
import { Card, Market, Pending, cachedMe, me } from './armory';
import { ART, Btn, F, Field, Icon, IconBtn, IconName, Seg, T } from './ui';
import { TH, THEMES, ThemeName } from './theme';
import { getJSON, LINKS, setJSON } from './store';
import { APP_VERSION, checkUpdate, installUpdate, Update } from './update';
import { setFx, setMusic, useSound } from './sfx';
import VanaSync from './vanasync/VanaSync';

type Tab = 'home' | 'play' | 'market' | 'chat' | 'me';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' }, { id: 'play', label: 'Play', icon: 'play' }, { id: 'market', label: 'Market', icon: 'bag' },
  { id: 'chat', label: 'Chat', icon: 'chat' }, { id: 'me', label: 'Me', icon: 'person' },
];
// Home holds the news, the wiki and kenny-wong's World monitor behind a switch (before 2.0: a Wiki tab)
type Lib = 'home' | 'wiki' | 'world';
const LIBS: { id: Lib; label: string }[] = [{ id: 'home', label: 'Home' }, { id: 'wiki', label: 'Wiki' }, { id: 'world', label: 'World' }];
type MeView = 'char' | 'squad';
const MES: { id: MeView; label: string }[] = [{ id: 'char', label: 'Character' }, { id: 'squad', label: 'Squad' }];
const TITLE: Record<Tab, string> = { home: 'XI: Forever Offline', chat: 'Stinkshell chat', play: 'Play', market: 'Market', me: 'My characters' };
const WIDE = Platform.OS === 'web';

/** Settings, up from the bottom: sound, the look, the app's version and (for testing) the chat room's address. */
function Settings({ close, update, setUpdate, gallery, onGallery, showBar, onShowBar }: { showBar:boolean; onShowBar:(v:boolean)=>void; gallery:boolean; onGallery:(v:boolean)=>void; close: () => void; update: Update | null; setUpdate: (u: Update | null) => void }) {
  const sound = useSound();
  const insets = useSafeAreaInsets();
  const [relay, setRelay] = useState('');
  const [more, setMore] = useState(false);
  const [note, setNote] = useState('');
  const [upNote, setUpNote] = useState('');
  useEffect(() => { getJSON('stink.relay', '').then(setRelay); }, []);
  const checkNow = async () => {
    setUpNote('Checking...');
    const u = await checkUpdate();
    if (u === 'error') setUpNote("Couldn't reach GitHub. Check your connection.");
    else { setUpdate(u); setUpNote(u ? '' : `You have the newest version (${APP_VERSION}).`); }
  };
  const pickLook = async (name: ThemeName) => {
    await setJSON('app.theme', name);
    if (Platform.OS === 'web') { try { (globalThis as any).location.reload(); } catch {} return; }
    setNote(name === TH.name ? '' : `${THEMES[name].label} is set. Close the app and open it again to see it.`);
  };
  const row = (label: string, on: boolean, set: (v: boolean) => void) => (
    <View style={st.setRow}>
      <T style={st.setLabel}>{label}</T>
      <Switch value={on} onValueChange={set} accessibilityLabel={label}
        trackColor={{ false: TH.barBg, true: TH.chipOn }} thumbColor={on ? TH.chipOnEdge : TH.dim}
        {...(Platform.OS === 'web' ? { activeThumbColor: TH.chipOnEdge } as any : null)} />
    </View>
  );
  return (
    <Pressable style={[StyleSheet.absoluteFill, st.shade]} onPress={close} accessibilityLabel="Close settings">
      <Pressable style={[st.sheet, { paddingBottom: insets.bottom + 10 }]} onPress={() => {}}>
        <View style={st.sheetHead}>
          <T style={st.sheetTitle}>Settings</T>
          <IconBtn name="close" label="Close" onPress={close} size={18} color={TH.dim} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 6 }}>
          <T style={st.setHead}>Sound</T>
          {row('Sound effects', sound.fx, setFx)}
          {row('Game music', sound.music, setMusic)}
          {row('Show VanaSync mini-player', showBar, onShowBar)}
          <T style={st.setText}>Pin playback controls above the tabs. Hiding them keeps your music playing. Open Play → VanaSync to listen or stop.</T>

          <T style={st.setHead}>Look</T>
          <View style={st.looks}>
            {(Object.keys(THEMES) as ThemeName[]).map((n) => (
              <Pressable key={n} onPress={() => pickLook(n)} accessibilityRole="button" accessibilityLabel={THEMES[n].label}
                style={[st.look, n === TH.name && st.lookOn]}>
                <T style={[st.lookText, n === TH.name && { color: TH.accent }]} numberOfLines={1}>{THEMES[n].label}</T>
                {n === TH.name ? <Icon name="check" size={15} color={TH.accent} /> : null}
              </Pressable>
            ))}
          </View>
          {note ? <T style={[st.setText, { color: TH.accent, marginTop: 6 }]}>{note}</T> : null}

          {row('Game screenshots', gallery, onGallery)}
          <T style={st.setText}>Use scenes from Vana’diel on Home and Play. Turn this off for your theme’s original artwork.</T>
          <T style={st.setHead}>About</T>
          <T style={st.setText}>Game screenshots from WE ARE VANA’DIEL © SQUARE ENIX.</T>
          <T style={st.setText}>XIFO app {APP_VERSION}. Free and open source (GPL-3.0). An unofficial fan project, not affiliated with Square Enix.</T>
          {Platform.OS !== 'web' ? (
            <View style={{ marginTop: 8, alignItems: 'flex-start' }}>
              {update ? (
                <Btn small primary label={`Update to ${update.tag}`} onPress={() => installUpdate(update, setUpNote)} />
              ) : (
                <Btn small label="Check for updates" onPress={checkNow} />
              )}
              {upNote ? <T style={[st.setText, { marginTop: 4 }]}>{upNote}</T> : null}
              {update ? <T style={[st.setText, { marginTop: 4 }]}>Version {update.tag} is out (you have {APP_VERSION}). It installs over this one and keeps your pairing.</T> : null}
            </View>
          ) : null}

          <Pressable onPress={() => setMore((v) => !v)} accessibilityRole="button" accessibilityLabel="For testing" hitSlop={6}>
            <T style={[st.setHead, { marginBottom: 0 }]}>For testing {more ? '▴' : '▾'}</T>
          </Pressable>
          {more ? (
            <View style={{ marginTop: 6 }}>
              <T style={st.setText}>Chat room address (leave empty for the real one)</T>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                <Field boxStyle={{ flex: 1 }} value={relay} onChangeText={setRelay} placeholder={LINKS.relay} autoCapitalize="none" keyboardType="url" />
                <Btn small label="Save" onPress={() => { setJSON('stink.relay', relay.trim()); close(); }} />
              </View>
            </View>
          ) : null}
        </ScrollView>
      </Pressable>
    </Pressable>
  );
}

export default function Desktop({initialGallery}: {initialGallery?:boolean} = {}) {
  const [radio, setRadio] = useState(false);
  const [showBar, setShowBar] = useState(false);
  // Delay audio setup until the user opts in or opens the full player. Retain one session thereafter.
  const [opened, setOpened] = useState(false);
  const barChanged = React.useRef(false);
  const barWrites = React.useRef(Promise.resolve());
  const onShowBar = (on:boolean) => {
    barChanged.current = true;
    setShowBar(on);
    if (on) setOpened(true);
    barWrites.current = barWrites.current.then(() => setJSON('xifo.vsr.showBar',on));
  };
  useEffect(() => {
    let live = true;
    getJSON<boolean>('xifo.vsr.showBar',false).then(value => {
      if (live && !barChanged.current && value === true) { setShowBar(true); setOpened(true); }
    });
    return () => { live = false; };
  },[]);
  const returnTo = React.useRef<HTMLElement | null>(null);
  const showRadio = () => {
    if (WIDE && typeof document !== 'undefined') returnTo.current = document.activeElement as HTMLElement;
    setOpened(true);
    setRadio(true);
  };
  const collapse = () => {
    setRadio(false);
    if (WIDE) requestAnimationFrame(() => returnTo.current?.focus?.({ preventScroll: true }));
  };
  const [tab, setTab] = useState<Tab>('home');
  const [game, setGame] = useState<Game | null>(null);       // null: the tiles
  const [lib, setLib] = useState<Lib>('home');
  const [side, setSide] = useState<Side>('bags');
  const [meView, setMeView] = useState<MeView>('char');
  const [paired, setPaired] = useState(true);
  const [selected, select] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [listening, setListening] = useState(false);
  const revision = React.useRef(0);
  const [settings, setSettings] = useState(false);
  const [gallery, setGallery] = useState(initialGallery ?? (TH.name === 'dark'));
  const onGallery = (v:boolean) => {
    setGallery(v);
    void setJSON('app.scenery', v);
  };
  const [count, setCount] = useState<number | null>(null);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [market, setMarket] = useState<Market | null>(null);     // (2.0) the auction house and orders waiting for PLAY
  const [pending, setPending] = useState<Pending[]>([]);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const [update, setUpdate] = useState<Update | null>(null);
  const sound = useSound();
  const insets = useSafeAreaInsets();
  useEffect(() => { checkUpdate().then((u) => { if (u && u !== 'error') setUpdate(u); }); }, []);
  const selectedName = cards?.find(c => c.name === selected)?.name ?? cards?.[0]?.name;
  const clearCards = React.useCallback(() => {
    revision.current++;
    setCards(null); setMarket(null); setPending([]); select(undefined);
    setPaired(false); setLoading(false); setNotice('');
  }, []);
  // Pairing, refreshes and pending orders must be reflected in every open view.
  const loadCards = React.useCallback(async (initial = false) => {
    const generation = ++revision.current;
    setLoading(true);
    if (initial) {
      const cached = await cachedMe();
      if (generation !== revision.current) return;
      if (cached) {
        setCards(cached.cards); setMarket(cached.market || null); setPending(cached.pending || []);
      }
    }
    const out = await me();
    if (generation !== revision.current) return;
    setLoading(false);
    if (out.unpaired) { clearCards(); return; }
    if (out.cards) {
      setPaired(true); setCards(out.cards); setMarket(out.market || null); setPending(out.pending || []);
      select(old => out.cards!.some(c => c.name === old) ? old : out.cards![0]?.name);
    }
    setNotice(out.error || '');
  }, [clearCards]);
  const reload = React.useCallback(() => { void loadCards(); }, [loadCards]);
  useEffect(() => { void loadCards(true); }, [loadCards]);

  // a screen is made the first time it shows (also when the game used last arrives from storage after Play was opened)
  useEffect(() => {
    const k = tab === 'play' ? game || 'hub' : tab === 'home' ? lib : tab;
    setSeen((s) => (s[k] ? s : { ...s, [k]: true }));
  }, [tab, game, lib]);
  // Android's back button closes Settings first
  useEffect(() => {
    if (Platform.OS !== 'android' || !settings) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setSettings(false); return true; });
    return () => sub.remove();
  }, [settings]);
  const go = (t: Tab) => { setRadio(false); setTab(t); setSettings(false); };
  const pick = (g: Game | null) => setGame(g);
  const pickLib = (l: Lib) => setLib(l);
  const playing = (g: Game) => !radio && tab === 'play' && game === g;
  // Android's back button: from a game back to the tiles
  useEffect(() => {
    if (Platform.OS !== 'android' || !(tab === 'play' && game) || settings || radio) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setGame(null); return true; });
    return () => sub.remove();
  }, [tab, game, settings, radio]);
  useEffect(() => {
    if (!radio || settings) return;
    if (WIDE) {
      const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') collapse(); };
      document.addEventListener('keydown', esc);
      return () => document.removeEventListener('keydown', esc);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { collapse(); return true; });
    return () => sub.remove();
  }, [radio, settings]);
  const gameLabel = GAMES.find((g) => g.id === game)?.label || '';
  const loud = sound.fx || sound.music;
  const hide = (shown: boolean) => [st.screen, !shown && st.hidden];

  return (
    <ImageBackground source={ART.wallpaper} style={{ flex: 1, backgroundColor: '#0A1030' }} resizeMode="cover"
      imageStyle={[WIDE ? { width: '100%', height: '100%' } : undefined,
        TH.name === 'dark' && Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as import('react-native').ImageStyle) : undefined]}>
      {TH.name === 'dark' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(4,8,28,0.48)' }]} /> : null}
      <StatusBar style={TH.statusBar} />
      <View style={[{ flex: 1 }, WIDE && st.column]}>
        <LinearGradient colors={TH.titleGrad as any} style={[st.top, { paddingTop: insets.top, paddingLeft: Math.max(insets.left, 12), paddingRight: Math.max(insets.right, 2) }]}>
          <View style={st.topRow}>
            {radio ? <>
              <IconBtn name="back" label="Collapse VanaSync" color={TH.titleText} onPress={collapse} style={{ marginLeft: -8 }} />
              <T style={st.topTitle}>VanaSync</T>
            </> : <>
            {tab === 'play' && game ? (
              <IconBtn name="back" label="Back to the games" color={TH.titleText} onPress={() => pick(null)} style={{ marginLeft: -8 }} />
            ) : null}
            {tab === 'home' ? <Seg items={LIBS} value={lib} onChange={pickLib} style={{ flex: 1, marginRight: 4 }} />
              : tab === 'market' ? <Seg items={SIDES} value={side} onChange={setSide} style={{ flex: 1, marginRight: 4 }} />
              : tab === 'me' ? <Seg items={MES} value={meView} onChange={setMeView} style={{ flex: 1, marginRight: 4 }} />
              : <T style={st.topTitle} numberOfLines={1}>{tab === 'play' && game ? gameLabel : TITLE[tab]}</T>}
            {tab === 'play' ? (
              <IconBtn name={loud ? 'sound' : 'mute'} label={loud ? 'Mute game sounds' : 'Enable game sounds'} color={TH.titleText}
                onPress={() => { setFx(!loud); setMusic(!loud); }} />
            ) : null}
            </>}
            <IconBtn name="gear" label="Settings" color={TH.titleText} dot={!!update} onPress={() => setSettings((v) => !v)} />
          </View>
        </LinearGradient>
        <View style={[{ flex: 1, paddingLeft: insets.left, paddingRight: insets.right }, radio && st.hidden]}>
          <View style={hide(tab === 'chat')}><ChatScreen onCount={setCount} /></View>
          {seen.wiki && <View style={hide(tab === 'home' && lib === 'wiki')}><WikiScreen /></View>}
          {seen.world && <View style={hide(tab === 'home' && lib === 'world')}><WorldScreen active={tab === 'home' && lib === 'world' && !settings && !radio} /></View>}
          <View style={hide(tab === 'home' && lib === 'home')}>
            <NewsScreen gallery={gallery} active={tab === 'home' && lib === 'home' && !settings && !radio}
              goChat={() => go('chat')} goWiki={() => { setTab('home'); setLib('wiki'); }}
              top={<SinceAway cards={cards} market={market} pending={pending} paired={paired} selectedName={selectedName}
                onMarket={() => { setSide('ah'); go('market'); }} onMe={() => { setMeView('char'); go('me'); }} />} />
          </View>
          {seen.hub && <View style={hide(tab === 'play' && !game)}><PlayHub gallery={gallery} active={tab === 'play' && !game && !settings && !radio} open={pick} listening={listening} openRadio={showRadio} /></View>}
          {seen.market && <View style={hide(tab === 'market')}><MarketScreen side={side} cards={cards} market={market} pending={pending} paired={paired} reload={reload} selectedName={selectedName} select={select} /></View>}
          {seen.cb && <View style={hide(playing('cb'))}><CrystalBoyScreen active={playing('cb')} /></View>}
          {seen.gb && <View style={hide(playing('gb'))}><GambitsPage /></View>}
          {seen.fish && <View style={hide(playing('fish'))}><FishScreen cardsHint={cards} goMe={() => go('me')} active={playing('fish')} /></View>}
          {seen.craft && <View style={hide(playing('craft'))}><CraftScreen cardsHint={cards} goMe={() => go('me')} active={!settings && playing('craft')} /></View>}
          {seen.vent && <View style={hide(playing('vent'))}><VenturesScreen active={playing('vent')} /></View>}
          {seen.tm && <View style={hide(playing('tm'))}><TetraScreen active={playing('tm')} goMe={() => go('me')} /></View>}
          {seen.wx && <View style={hide(playing('wx'))}><WeatherScreen active={playing('wx')} /></View>}
          {seen.me && <View style={hide(tab === 'me')}><MeScreen view={meView} cards={cards} pending={pending} paired={paired} loading={loading} note={notice}
            selectedName={selectedName} select={select} reload={reload} clearCards={clearCards} /></View>}
        </View>
        {opened && <VanaSync expanded={radio} showBar={showBar} onShowBar={onShowBar} open={showRadio} onPlaying={setListening} />}
        <LinearGradient colors={TH.taskGrad as any} style={[st.bar, { paddingBottom: insets.bottom }]}>
          {TABS.map((t) => {
            const on = tab === t.id;
            const tint = on ? TH.barOn : TH.barIcon;
            return (
              <Pressable key={t.id} onPress={() => go(t.id)} accessibilityRole="tab" accessibilityLabel={t.label}
                aria-selected={on} style={({ pressed }) => [st.tab, pressed && { backgroundColor: TH.barOnBg }]}>
                {on && <View pointerEvents="none" style={st.tabLight} />}
                <View style={[st.tabPatch, on && { backgroundColor: TH.barOnBg }]}>
                  <Icon name={t.icon} size={22} color={tint} />
                  {t.id === 'chat' && count ? <View style={[st.live, { backgroundColor: TH.dotOn }]} /> : null}
                </View>
                <T style={[st.tabText, { color: tint }, on && { fontFamily: F.bold }]} numberOfLines={1}>{t.label}</T>
              </Pressable>
            );
          })}
        </LinearGradient>
        {settings && <Settings showBar={showBar} onShowBar={onShowBar} gallery={gallery} onGallery={onGallery} close={() => setSettings(false)} update={update} setUpdate={setUpdate} />}
      </View>
    </ImageBackground>
  );
}

const cinzel = TH.titleFont === 'Cinzel';
const st = StyleSheet.create({
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: 'rgba(0,0,0,0.35)' },
  screen: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  hidden: { display: 'none' },
  top: { borderBottomWidth: 1, borderBottomColor: TH.taskEdge },
  topRow: { height: 46, flexDirection: 'row', alignItems: 'center' },
  topTitle: { flex: 1, color: TH.titleText, fontFamily: TH.titleFont, fontSize: cinzel ? 17 : 18, letterSpacing: cinzel ? 0.6 : 0.2,
    textShadowColor: TH.titleTextShadow, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  bar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: TH.taskEdge },
  tab: { flex: 1, height: 58, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabLight: { position: 'absolute', top: 0, width: 34, borderRadius: 1, height: 2, backgroundColor: TH.barOn },
  tabPatch: { width: 48, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: F.semi, fontSize: 12, letterSpacing: 0.2 },
  live: { position: 'absolute', top: 2, right: 11, width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.5)' },
  shade: { backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end', zIndex: 10 },
  sheet: { maxHeight: '86%', backgroundColor: TH.menuBg, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderWidth: 1, borderBottomWidth: 0,
    borderColor: TH.paneEdge },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 4, paddingTop: 4 },
  sheetTitle: { flex: 1, fontFamily: TH.titleFont, fontSize: cinzel ? 17 : 18, color: TH.menuText },
  setHead: { fontFamily: F.bold, fontSize: 11.5, letterSpacing: 0.9, textTransform: 'uppercase', color: TH.menuSub, marginTop: 16, marginBottom: 6 },
  setRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  setLabel: { flex: 1, fontSize: 15.5, color: TH.menuText },
  setText: { fontSize: 13.5, lineHeight: 19, color: TH.menuSub },
  looks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  look: { width: '48%', flexGrow: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6,
    paddingHorizontal: 12, borderWidth: 1, borderColor: TH.line, borderRadius: 8 },
  lookOn: { borderColor: TH.accent },
  lookText: { flex: 1, fontSize: 14.5, color: TH.menuText },
});
