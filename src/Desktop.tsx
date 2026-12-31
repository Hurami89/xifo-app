// Five persistent tools share the roster. VanaSync expands over them without remounting the active tool.
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, ImageBackground, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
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
import StableScreen from './StableScreen';
import VenturesScreen from './VenturesScreen';
import WeatherScreen from './WeatherScreen';
import TetraScreen from './TetraScreen';
import PlayHub, { Game, GAMES, PinPicker } from './PlayHub';
import MarketScreen, { Side, SIDES } from './MarketScreen';
import SinceAway from './SinceAway';
import CrystalBoyScreen from './CrystalBoyScreen';
import { GambitsPage } from './GambitsScreen';
import { Card, Market, Pending, cachedMe, me } from './armory';
import { ART, Btn, F, Field, Icon, IconBtn, IconName, T } from './ui';
import { TH, THEMES, ThemeName } from './theme';
import { getJSON, LINKS, setJSON } from './store';
import { APP_VERSION, checkUpdate, installUpdate, Update } from './update';
import { setFx, setMusic, toggleMute, useSound } from './sfx';
import { CrystalSeg, CrystalTab } from './CrystalNav';
import { useSceneryMotion } from './scenery';
import VanaSync from './vanasync/VanaSync';
import { InstallBanner, OfflineSettings } from './OfflinePanel';

type Tab = 'home' | 'play' | 'market' | 'chat' | 'me';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' }, { id: 'play', label: 'Play', icon: 'play' }, { id: 'market', label: 'Market', icon: 'bag' },
  { id: 'chat', label: 'Chat', icon: 'chat' }, { id: 'me', label: 'Me', icon: 'person' },
];
// Home holds the news, the wiki and kenny-wong's World monitor behind a switch (before 2.0: a Wiki tab)
type Lib = 'home' | 'wiki' | 'world';
const LIBS: { id: Lib; label: string }[] = [{ id: 'home', label: 'News' }, { id: 'wiki', label: 'Wiki' }, { id: 'world', label: 'World' }];
type MeView = 'char' | 'squad';
const MES: { id: MeView; label: string }[] = [{ id: 'char', label: 'Character' }, { id: 'squad', label: 'Squad' }];
type Channel = 'chat' | 'vs';
const CHANNELS: { id: Channel; label: string }[] = [{ id: 'chat', label: 'Stinkshell' }, { id: 'vs', label: 'VanaSync' }];
const TITLE: Record<Tab, string> = { home: 'XI: Forever Offline', chat: 'Stinkshell chat', play: 'Play', market: 'Market', me: 'My characters' };
const WIDE = Platform.OS === 'web';

/** Settings, up from the bottom: sound, the look, the app's version and (for testing) the chat room's address. */
type PinProps = {pinned: Game; onPin: (id: Game) => void};
function Settings({ close, update, setUpdate, gallery, onGallery, showBar, onShowBar, pinned, onPin }: PinProps & {
  showBar:boolean; onShowBar:(v:boolean)=>void; gallery:boolean; onGallery:(v:boolean)=>void;
  close: () => void; update: Update | null; setUpdate: (u: Update | null) => void;
}) {
  const [picking, setPicking] = useState(false);
  const closePicker = React.useCallback(() => setPicking(false), []);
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
    <View style={[StyleSheet.absoluteFill, st.shade]}>
      {/* Keep outside taps separate from the scroll gesture inside the sheet. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close settings" />
      <View style={[st.sheet, (Platform.OS === 'android' || picking) && { height: '86%' }, { paddingBottom: insets.bottom + 10 }]}>
        <View style={st.sheetHead}>
          <T style={st.sheetTitle}>Settings</T>
          <IconBtn name="close" label="Close" onPress={close} size={18} color={TH.dim} />
        </View>
        {picking ? <PinPicker pinned={pinned} onPin={onPin} close={closePicker}/> :
        <ScrollView style={Platform.OS === 'android' ? { flex: 1 } : undefined}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 6 }}>
          {/* Keep the update action reachable even before the first swipe on short displays. */}
          {Platform.OS === 'android' ? (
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

          <T style={st.setHead}>Sound</T>
          {sound.muted && <Btn wrap label="Game sounds muted · Restore sound" onPress={toggleMute} />}
          {row('Sound effects', sound.fx, setFx)}
          {row('Game music', sound.music, setMusic)}
          {row('Show VanaSync mini-player', showBar, onShowBar)}
          <T style={st.setText}>Pin playback controls above the tabs. Hiding them keeps your music playing. Open Chat and choose VanaSync to listen or stop.</T>

          <T style={st.setHead}>Play</T>
          <Btn wrap label={'Pinned activity · ' + (GAMES.find(g=>g.id===pinned) || GAMES[0]).label + '  ›'} onPress={() => setPicking(true)} />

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

          {row('Profile and sidebar scenery', gallery, onGallery)}
          <T style={st.setText}>Show scenes from Vana’diel on your character profile and wide sidebar in the dark theme.</T>
          {Platform.OS === 'web' ? <OfflineSettings head={st.setHead} text={st.setText} /> : null}
          <T style={st.setHead}>About</T>
          <T style={st.setText}>Game screenshots from WE ARE VANA’DIEL © SQUARE ENIX.</T>
          <T style={st.setText}>XIFO app {APP_VERSION}. Free and open source (GPL-3.0). An unofficial fan project, not affiliated with Square Enix.</T>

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
        </ScrollView>}
      </View>
    </View>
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
  const {width,height,fontScale}=useWindowDimensions();
  const wide=width >= 940 && height >= 545 && fontScale <= 1.35;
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
  const [pinned, setPinned] = useState<Game>('vent');
  const pinChanged = React.useRef(false);
  const pinWrites = React.useRef(Promise.resolve());
  useEffect(() => {
    let live = true;
    getJSON<string>('play.pin', 'vent').then(id => {
      const choice = GAMES.find(g => g.id === id);
      if (live && !pinChanged.current && choice) setPinned(choice.id);
    });
    return () => {live = false;};
  }, []);
  const onPin = (id:Game) => {
    pinChanged.current = true;
    setPinned(id);
    pinWrites.current = pinWrites.current.then(() => setJSON('play.pin',id));
  };
  const favorite = GAMES.find(g=>g.id===pinned) || GAMES[0];
  const [lib, setLib] = useState<Lib>('home');
  const [side, setSide] = useState<Side>('bags');
  const [meView, setMeView] = useState<MeView>('char');
  const [paired, setPaired] = useState(true);
  const [selected, select] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const revision = React.useRef(0);
  const [settings, setSettings] = useState(false);
  const { motion } = useSceneryMotion(!settings);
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

  // Mount each tool when first visited and keep its state across tabs.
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
  const go = (t: Tab) => {
    // Tapping the active tab is a quick return from a game or sub-page.
    if (t===tab && !radio) {
      if(t==='play') setGame(null);
      if(t==='home') setLib('home');
    }
    setRadio(false);
    setTab(t);
    setSettings(false);
  };
  const pick = (g: Game | null) => setGame(g);
  const pickChannel = (id: Channel) => {
    if (id === 'chat') go('chat');
    else if (!radio) showRadio();
  };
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
  const loud = !sound.muted && (sound.fx || sound.music);
  const full = !radio && ((tab === 'home' && lib === 'home') || (tab === 'play' && !game));
  const reading = wide && !radio && tab !== 'play';
  const hide = (shown: boolean) => [st.screen, !shown && st.hidden];
  const navigation = (
        <LinearGradient accessibilityRole="tablist" colors={TH.taskGrad as any} style={[st.bar, wide && st.side, { paddingBottom: Math.max(6, insets.bottom) }]}>
          {wide && gallery && cinzel && <View pointerEvents="none" style={st.vignette}>
            <Image source={require('../assets/scenery/islands.jpg')} accessible={false} resizeMode="cover" style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]}/>
            <LinearGradient style={StyleSheet.absoluteFill} colors={['#0F2135','rgba(15,33,53,.54)','rgba(9,21,36,.35)','#0C1A2D']}/>
          </View>}
          {wide && <>
            <View style={[st.brand,{paddingTop:Math.max(insets.top,22)}]}>
              <View style={st.crestOuter}><T allowFontScaling={false} style={st.crest}>XI</T></View>
              <T style={st.wordmark}>Forever Offline</T>
            </View>
          </>}
          {TABS.map(t => <CrystalTab key={t.id} {...t} wide={wide} motion={motion}
            selected={(radio ? 'chat' : tab) === t.id} live={t.id === 'chat' && !!count} onPress={() => go(t.id)} />)}
          {wide && <View style={st.foot}><T style={st.build}>XIFO   ·   v{APP_VERSION}</T></View>}
        </LinearGradient>
  );

  return (
    <ImageBackground source={ART.wallpaper} style={{ flex: 1, backgroundColor: '#0A1030' }} resizeMode="cover"
      imageStyle={[WIDE ? { width: '100%', height: '100%' } : undefined,
        TH.name === 'dark' && Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as import('react-native').ImageStyle) : undefined]}>
      {TH.name === 'dark' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(4,12,24,0.94)' }]} /> : null}
      <StatusBar style={TH.statusBar} />
      <View style={[st.shell,wide && st.wideShell]}>
        {wide && navigation}
        <View style={[st.column,full && st.roomy, reading && !full && st.reading, wide && {alignSelf:'stretch'}, wide && !full && st.panel]}>
        <LinearGradient colors={TH.titleGrad as any} style={[st.top, { paddingTop: insets.top, paddingLeft: Math.max(insets.left, wide ? 22 : 12), paddingRight: Math.max(insets.right, wide ? 14 : 10) }]}>
          {cinzel && <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden'}]}>
            <Image source={TH.wallpaper} accessible={false} resizeMode="cover" style={st.sky} />
            <LinearGradient colors={['#08162980','#091626DC','#091626']} style={StyleSheet.absoluteFill} />
          </View>}
          <View style={st.topRow}>
            {cinzel && !radio && ((tab==='play' && !game) || (!wide && tab==='home' && width>=360 && fontScale<=1.12)) &&
              <Image accessible={false} source={require('../assets/ui/adventure/crystal.png')} style={st.stamp} />}
            {tab === 'chat' || radio ? <>
              {radio && tab !== 'chat' &&
                <IconBtn name="back" label="Collapse VanaSync" color={TH.titleText} onPress={collapse} style={{marginLeft:-8}} />}
              <CrystalSeg motion={motion} items={CHANNELS} value={radio ? 'vs' : 'chat'} onChange={pickChannel}
                style={{flex:1, maxWidth:wide ? 360 : undefined, marginRight:4}} />
            </> : <>
            {tab === 'play' && game ? (
              <IconBtn name="back" label="Back to the games" color={TH.titleText} onPress={() => pick(null)} style={cinzel ? st.roundIcon : { marginLeft: -8 }} />
            ) : null}
            {tab === 'home' ? <CrystalSeg motion={motion} items={LIBS} value={lib} onChange={pickLib} style={{ flex: 1, maxWidth: wide ? 312 : undefined, marginRight: 4 }} />
              : tab === 'market' ? <CrystalSeg motion={motion} items={SIDES} value={side} onChange={setSide} style={{ flex: 1, maxWidth: wide ? 360 : undefined, marginRight: 4 }} />
              : tab === 'me' ? <CrystalSeg motion={motion} items={MES} value={meView} onChange={setMeView} style={{ flex: 1, maxWidth: wide ? 360 : undefined, marginRight: 4 }} />
              : <T accessibilityRole="header" style={[st.topTitle, cinzel && !game && st.playTitle]} numberOfLines={2}>{tab === 'play' && game ? gameLabel : TITLE[tab]}</T>}
            {tab === 'play' ? (
              <IconBtn name={loud ? 'sound' : 'mute'} label={loud ? 'Mute game sounds' : 'Enable game sounds'}
                style={cinzel ? st.roundIcon : undefined} color={cinzel ? '#FFF7E4' : TH.titleText} onPress={toggleMute} />
            ) : null}
            </>}
            {wide && (radio || tab !== 'play') && <View style={{flex:1}}/>}
            <IconBtn name="gear" label="Settings" color={cinzel ? '#FFF7E4' : TH.titleText} style={cinzel ? st.roundIcon : undefined} dot={!!update} onPress={() => setSettings((v) => !v)} />
          </View>
        </LinearGradient>
        <View style={[{ flex: 1, paddingLeft: insets.left, paddingRight: insets.right }, radio && st.hidden]}>
          <View style={hide(tab === 'chat')}><ChatScreen onCount={setCount} /></View>
          {seen.wiki && <View style={hide(tab === 'home' && lib === 'wiki')}><WikiScreen /></View>}
          {seen.world && <View style={hide(tab === 'home' && lib === 'world')}><WorldScreen active={tab === 'home' && lib === 'world' && !settings && !radio} /></View>}
          <View style={hide(tab === 'home' && lib === 'home')}>
            <NewsScreen wide={wide} goForecast={() => { go('play'); pick('wx'); }} active={tab === 'home' && lib === 'home' && !settings && !radio}
              goChat={() => go('chat')} goWiki={() => { setTab('home'); setLib('wiki'); }}
              install={<InstallBanner />} top={<SinceAway cards={cards} market={market} pending={pending} paired={paired} selectedName={selectedName}
                pinnedLabel={favorite.label} onPlay={() => { go('play'); pick(favorite.id); }}
                onMarket={() => { setSide('ah'); go('market'); }} onMe={() => { setMeView('char'); go('me'); }} />} />
          </View>
          {seen.hub && <View style={hide(tab === 'play' && !game)}><PlayHub wide={wide} active={tab === 'play' && !game && !settings && !radio} open={pick} pinned={favorite.id} onPin={onPin} /></View>}
          {seen.market && <View style={hide(tab === 'market')}><MarketScreen side={side} cards={cards} market={market} pending={pending} paired={paired} reload={reload} selectedName={selectedName} select={select} /></View>}
          {seen.cb && <View style={hide(playing('cb'))}><CrystalBoyScreen active={playing('cb')} /></View>}
          {seen.gb && <View style={hide(playing('gb'))}><GambitsPage /></View>}
          {seen.fish && <View style={hide(playing('fish'))}><FishScreen cardsHint={cards} goMe={() => go('me')} active={playing('fish')} visualsActive={!settings && playing('fish')} /></View>}
          {seen.craft && <View style={hide(playing('craft'))}><CraftScreen cardsHint={cards} goMe={() => go('me')} active={!settings && playing('craft')} /></View>}
          {seen.stable && <View style={hide(playing('stable'))}><StableScreen active={!settings && playing('stable')}
            cards={cards} selectedName={selectedName} select={select} paired={paired} loading={loading} reload={reload}
            goMe={() => { setMeView('char'); go('me'); }} /></View>}
          {seen.vent && <View style={hide(playing('vent'))}><VenturesScreen active={playing('vent')} /></View>}
          {seen.tm && <View style={hide(playing('tm'))}><TetraScreen active={playing('tm')} goMe={() => go('me')} /></View>}
          {seen.wx && <View style={hide(playing('wx'))}><WeatherScreen active={!settings && playing('wx')} /></View>}
          {seen.me && <View style={hide(tab === 'me')}><MeScreen gallery={gallery} wide={wide} view={meView} cards={cards} pending={pending} paired={paired} loading={loading} note={notice}
            selectedName={selectedName} select={select} reload={reload} clearCards={clearCards} /></View>}
        </View>
        {opened && <VanaSync expanded={radio} showBar={showBar} onShowBar={onShowBar} open={showRadio} />}
        {!wide && navigation}
        </View>
        {settings && <Settings pinned={favorite.id} onPin={onPin} showBar={showBar} onShowBar={onShowBar} gallery={gallery} onGallery={onGallery} close={() => setSettings(false)} update={update} setUpdate={setUpdate} />}
      </View>
    </ImageBackground>
  );
}

const cinzel = TH.titleFont === 'Cinzel';
const st = StyleSheet.create({
  shell:{flex:1,width:'100%',alignSelf:'center',maxWidth:820},
  wideShell:{maxWidth:1360,flexDirection:'row',alignItems:'stretch',paddingHorizontal:14,gap:14},
  column:{flex:1,width:'100%',alignSelf:'center',maxWidth:760,overflow:'hidden',backgroundColor:cinzel?'#091626':undefined},
  roomy:{maxWidth:1150},
  reading:{maxWidth:900},
  panel:{alignSelf:'stretch',marginHorizontal:'auto',borderLeftWidth:1,borderRightWidth:1,borderColor:TH.rowLine},
  stamp:{width:25,height:35,marginRight:4},
  sky:{width:'100%',height:'195%',position:'absolute',top:'-12%'},
  roundIcon:{borderRadius:22,borderWidth:1,borderColor:'#8EA9C44A',backgroundColor:'#0B1D319C'},
  playTitle:{fontSize:25,letterSpacing:.2,color:'#FFF7E4'},
  side:{width:188,flexDirection:'column',paddingHorizontal:10,paddingTop:0,gap:5,borderRightWidth:1,borderLeftWidth:1,borderTopWidth:0,borderColor:TH.rowLine},
  vignette:{position:'absolute',bottom:0,left:0,right:0,height:'42%',opacity:.45},
  brand:{alignItems:'center',gap:11,marginHorizontal:4,marginBottom:9,paddingBottom:18,borderBottomWidth:1,borderColor:TH.rowLine},
  crestOuter:{width:36,height:36,alignItems:'center',justifyContent:'center',transform:[{rotate:'45deg'}],
    borderWidth:1,borderRadius:5,borderColor:TH.barOn,backgroundColor:TH.barOnBg,marginVertical:8},
  crest:{transform:[{rotate:'-45deg'}],color:TH.barOn,fontSize:22,fontFamily:'Cinzel',letterSpacing:-1},
  wordmark:{fontSize:14,letterSpacing:.5,fontFamily:'Cinzel',color:TH.barOn,textAlign:'center'},
  foot:{flexGrow:1,justifyContent:'flex-end',alignItems:'center',paddingBottom:21},
  build:{fontFamily:F.semi,fontSize:11.5,letterSpacing:1.6,color:TH.barIcon},
  screen: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  hidden: { display: 'none' },
  top: { borderBottomWidth: cinzel ? 0 : 1, borderBottomColor: TH.taskEdge },
  topRow: { minHeight: cinzel ? 64 : 60, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: cinzel ? 6 : 0 },
  topTitle: { flex: 1, color: TH.titleText, fontFamily: TH.titleFont, fontSize: cinzel ? 17 : 18, letterSpacing: cinzel ? 0.6 : 0.2,
    textShadowColor: TH.titleTextShadow, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  bar: { flexDirection: 'row', paddingHorizontal: 6, paddingTop: cinzel ? 0 : 5, gap: 3, borderTopWidth: 1, borderTopColor: TH.taskEdge },
  shade: { backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end', zIndex: 10 },
  sheet: { alignSelf:'center',width:'100%',maxWidth:590,maxHeight: '86%', backgroundColor: TH.menuBg, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderWidth: 1, borderBottomWidth: 0,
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
