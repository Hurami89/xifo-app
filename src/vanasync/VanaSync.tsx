import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Image, ImageBackground, Platform, Pressable, ScrollView, StyleSheet,
  Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, Field, Icon, T } from '../ui';
import { getJSON, setJSON } from '../store';
import { reserveMusic } from '../sfx';
import { catalog, albums, songs, episodes, spots, Track, musicLabel, collectionQueue } from './catalog';
import { Preferences, STORE, Session } from './session';
import { createTransport } from './transport';
import { StationMark } from './StationMark';

const stations = ['Radio','Albums','Podcasts','Queue'] as const;
type Page = typeof stations[number];
type Shared = { s: Session };
const number = (i: number) => String(i).padStart(2, '0');
const clock = (n: number) => Math.floor(n / 60) + ':' + number(Math.floor(n % 60));
const midnight = '#0B1531', gold = '#F4D794', pale = '#BDCCEA';

function Button({ label, on, disabled, children, selected, compact, primary, fill, flat, dark }: {
  label: string; on: () => void; disabled?: boolean; children?: React.ReactNode;
  selected?: boolean; compact?: boolean; primary?: boolean; fill?: boolean; flat?: boolean; dark?: boolean;
}) {
  const [focus, set] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected }}
    onFocus={() => set(true)} onBlur={() => set(false)} disabled={disabled} onPress={on}
    style={({pressed}) => [st.button, dark && st.darkButton, compact && st.compact, fill && st.fill,
      flat && st.flat, selected && st.selected, primary && st.primary, focus && st.focus, (pressed || disabled) && {opacity:disabled ? .42 : .73}]}>
    {children ?? <T style={[st.buttonText, dark && { color: pale }, selected && { color: C.chipOnText }, primary && { color: midnight }]}>{label}</T>}
  </Pressable>;
}
function Cover({ t, size }: { t?: Track; size: number }) {
  const [bad, setBad] = useState(false);
  if (bad || !t?.art) return <StationMark diameter={size} />;
  return <Image source={t.art} accessible={false} onError={() => setBad(true)}
    style={{ width:size,height:size, borderRadius:size > 60 ? 7 : 4, borderWidth:1, borderColor:'#948467' }} />;
}
const animation = {useNativeDriver:Platform.OS !== 'web',isInteraction:false};

function usePlayerMotion(expanded:boolean) {
  const [allowed,setAllowed] = useState(false);
  useEffect(() => {
    // AppState tracks document visibility on web and foreground state on native.
    let foreground = AppState.currentState === 'active', reduced = true, changed = false;
    const update = () => setAllowed(foreground && !reduced);
    const app = AppState.addEventListener('change',state => { foreground = state === 'active'; update(); });
    const pref = AccessibilityInfo.addEventListener('reduceMotionChanged',value => {
      changed = true; reduced = value; update();
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (!changed) { reduced = value; update(); }
    }).catch(() => {});
    return () => { changed = true; app?.remove(); pref?.remove(); };
  },[]);
  return expanded && allowed;
}

// At 33⅓ RPM one turn takes 1.8 s. Finish any partial turn at the same speed
// before looping, so a pause freezes the record exactly where it was.
const Vinyl = React.memo(function Vinyl({size,spinning}: {size:number;spinning:boolean}) {
  const turns = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!spinning) return;
    let stopped = false;
    const revolution = (from:number) => Animated.timing(turns,{
      ...animation, toValue:1, duration:Math.round(1800*(1-from)), easing:Easing.linear,
    });
    const loop = Animated.loop(revolution(0));
    function start() {
      if (stopped) return;
      turns.setValue(0);
      loop.start();
    }
    turns.stopAnimation(at => {
      if (stopped) return;
      if (at > 0 && at < 1) revolution(at).start(({finished}) => { if (finished) start(); });
      else start();
    });
    return () => { stopped = true; loop.stop(); turns.stopAnimation(); };
  },[spinning,turns]);
  // Keep the same native rotation node attached across play/pause renders.
  const style = React.useMemo(() => ({position:'absolute' as const,right:0,transform:[{
    rotate:turns.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']}),
  }]}),[turns]);
  return <Animated.View pointerEvents="none" style={style}>
    <StationMark diameter={size} />
    {[16,23,152,265].map((angle,i) => <View key={angle}
      style={[StyleSheet.absoluteFill,{justifyContent:'center',transform:[{rotate:angle+'deg'}]}]}>
      <View style={{alignSelf:'flex-end',marginRight:size*.05,width:size*(i===0 ? .11 : .05),
        height:1.5,borderRadius:1,backgroundColor:i===0 ? gold : '#C2DCFFAB'}} />
    </View>)}
  </Animated.View>;
});

// Status animation, independent of volume. Only mounted in the full player.
function Signal({live,motion}: {live:boolean;motion:boolean}) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!live || !motion) return;
    const loop = Animated.loop(Animated.sequence([1,0].map(toValue => Animated.timing(pulse,
      {...animation,toValue,duration:470}))));
    loop.start();
    return () => {loop.stop();pulse.setValue(0);};
  },[live,motion,pulse]);
  return <View style={st.signal} accessible={false}>
    {[5,11,7,13,6].map((h,i) => <Animated.View key={i} style={{
      width:2,height:h,backgroundColor:live ? '#91F4DD' : gold,
      transform:[{scaleY:pulse.interpolate({inputRange:[0,1],outputRange:[1,i%2 ? .36 : 1.7]})}],
    }} />)}
  </View>;
}

function Now({ s, motion }: Shared & {motion:boolean}) {
  const t = s.current;
  const {width, fontScale} = useWindowDimensions();
  const small = width < 365 || fontScale > 1.25;
  const size = small ? 78 : width >= 480 ? 128 : 104;
  const state = s.error ? 'Unavailable' : s.status.loading ? 'Loading' : s.status.playing ? 'Now playing' : 'Paused';
  const live = !!t && s.status.playing;
  return <ImageBackground source={require('../../assets/art/vista_moon.png')} resizeMode="cover">
    <LinearGradient colors={['rgba(5,12,40,.28)','rgba(6,13,37,.8)','#091331']} style={[st.hero,small && {padding:13,gap:12}]}>
      <View style={[st.row,{justifyContent:'space-between'}]}>
        <View style={st.row}>
          <Signal live={live} motion={motion} />
          <T style={[st.kicker,{color:live ? '#ABF2E0' : gold}]}>{t ? state.toUpperCase() : 'XI FOREVER OFFLINE'}</T>
        </View>
        <T style={st.source} numberOfLines={1}>{t ? s.mode : 'VSR'}</T>
      </View>
      <View style={[st.row,{gap:small ? 12 : 18}]}>
        <View style={{width:size*1.22,height:size+4,justifyContent:'center'}} accessible={false}>
          <Vinyl size={size*.96} spinning={live && motion} />
          <View style={st.sleeve}>
            <Cover t={t ?? albums[1].info} size={size} key={t?.id} />
          </View>
        </View>
        <View style={st.flex}>
          <T style={[st.heroName,small && {fontSize:19}]}>{t?.title ?? 'VanaSync Radio'}</T>
          <T style={[st.heroMeta,{color:gold}]}>{t?.artist ?? 'J-NULL × NØX'}</T>
          <T style={st.heroMeta}>{t ? (t.role === 'spot' ? 'Station promo' : t.album)
            : 'Music from Vana’diel'}</T>
        </View>
      </View>
    </LinearGradient>
  </ImageBackground>;
}

function Timeline({s}: Shared) {
  const [w,setW] = useState(0);
  const {position, duration} = s.status;
  const fraction = duration ? Math.min(1,position/duration) : 0;
  const move = (delta: number) => s.seek(position + delta);
  const keys = Platform.OS === 'web' ? {onKeyDown:(e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -10 : 10); }
  }} as any : {};
  return <View style={[st.row,{paddingHorizontal:12, gap:9}]}>
    <T style={st.time}>{clock(position)}</T>
    <Pressable accessibilityRole="adjustable" accessibilityLabel="Seek in recording" disabled={!s.seekable}
      accessibilityValue={{ min:0, max:Math.ceil(duration), now:Math.floor(position), text:clock(position) }}
      accessibilityActions={[{name:'increment'},{name:'decrement'}]}
      onAccessibilityAction={e => move(e.nativeEvent.actionName === 'increment' ? 10 : -10)}
      onLayout={e => setW(e.nativeEvent.layout.width)} {...keys}
      onPress={e => { if (w) s.seek(duration * e.nativeEvent.locationX/w); }}
      style={[st.flex,{height:34, justifyContent:'center'}]}>
      <View style={st.progress} pointerEvents="none"><View style={{height:4,width:(fraction*100 + '%') as any,backgroundColor:gold}} /></View>
      {s.seekable && <View pointerEvents="none" style={[st.knob,{left:Math.max(0,(w-10)*fraction)}]} />}
    </Pressable>
    <T style={st.time}>{clock(duration)}</T>
  </View>;
}

function Skip({back = false}: {back?:boolean}) {
  return <View style={[st.row,{gap:2,transform:[{rotate:back ? '180deg' : '0deg'}]}]}>
    <View style={st.triangle} /><View style={[st.stroke,{height:15,width:2}]} />
  </View>;
}
function Controls({s,expanded,open,motion}: Shared & {expanded:boolean; open:()=>void; motion:boolean}) {
  const [more, setMore] = useState(false);
  useEffect(() => { setMore(false); },[expanded,!!s.current]);
  const {width,fontScale} = useWindowDimensions();
  const narrow = width < 424 || fontScale > 1.15;
  const tiny = width < 345 || fontScale > 1.3;
  const t = s.current;
  const { volume, muted } = s.prefs;
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!motion) return;
    return () => {scale.stopAnimation();scale.setValue(1);};
  },[motion,scale]);
  const toggle = () => {
    if (motion && t) {
      scale.setValue(.83);
      Animated.timing(scale,{...animation,toValue:1,duration:190,easing:Easing.out(Easing.cubic)}).start();
    }
    return t ? s.toggle() : s.start('Radio');
  };
  const previous = <Button label="Previous" on={() => s.previous()} disabled={!s.canPrev} compact dark flat><Skip back /></Button>;
  const next = <Button label="Next" on={() => s.next()} disabled={!s.canNext} compact dark flat><Skip /></Button>;
  const mute = <Button label={muted ? 'Unmute' : 'Mute'} on={() => s.volume(volume,!muted)} compact dark flat>
    <Icon name={muted ? 'mute' : 'sound'} color={muted ? gold : pale} size={20} />
  </Button>;
  const moreButton = <Button label={more ? 'Hide playback options' : 'Playback options'} on={() => setMore(!more)} compact flat dark>
    <Text style={{color:more ? gold : pale,fontSize:18,letterSpacing:1}}>•••</Text></Button>;
  const play = <Button label={s.error ? 'Retry' : s.active ? 'Pause' : 'Play'} on={toggle} primary compact>
    <Animated.View style={{transform:[{scale}]}}>
      {s.error ? <T style={{color:midnight,fontFamily:F.bold}}>Retry</T> : s.active
        ? <View style={[st.row,{gap:4}]}><View style={st.pause} /><View style={st.pause} /></View>
        : <View style={[st.triangle,{borderLeftColor:midnight,marginLeft:3,borderLeftWidth:13}]} />}
    </Animated.View>
  </Button>;
  const volumeBar = <View style={[st.row, {justifyContent:'center',gap:3,flexWrap:'wrap'}]}>
    {mute}
    <Button label="Volume down" dark compact on={() => s.volume(volume-.05)}><Text style={st.big}>−</Text></Button>
    <T style={[st.time,{width:54,textAlign:'center'}]}>{muted ? 'Muted' : Math.round(volume*100)+'%'}</T>
    <Button label="Volume up" dark compact on={() => s.volume(volume+.05)}><Text style={st.big}>+</Text></Button>
    {t && !expanded && <Button label="Stop" dark on={() => s.stop()} />}
  </View>;
  const transport = <>{previous}{play}{next}</>;
  if (expanded && !t) return <LinearGradient colors={['#203966',midnight]} style={[st.dock,{paddingHorizontal:16}]}>
    <Button label="Play VanaSync Radio" on={toggle} primary disabled={!s.ready || !s.pool.length}>
      <View style={[st.row,{gap:9}]}>
        {s.pool.length > 0 && <View style={[st.triangle,{borderLeftColor:midnight}]} />}
        <T style={[st.cta,{flexShrink:1}]}>{!s.ready ? 'Loading library…' : s.pool.length ? 'Play VanaSync Radio' : 'Include a song in Radio to play'}</T>
      </View>
    </Button>
  </LinearGradient>;
  return <LinearGradient colors={['#203966','#132448',midnight]} style={st.dock}>
    {t && !expanded && s.status.duration > 0 && <View style={st.miniRail} pointerEvents="none">
      <View style={{height:2,backgroundColor:gold,width:`${Math.max(0,Math.min(100,100*s.status.position/s.status.duration))}%`}} />
    </View>}
    {!!s.error && <T accessibilityLiveRegion="polite" style={st.error}>{s.error}</T>}
    {expanded && !!t && s.mode !== 'Radio' && <Timeline s={s} />}
    {more && !!t && <View style={{paddingVertical:4}}>{volumeBar}</View>}
    {expanded && t ? <View style={[st.row,{justifyContent:'space-evenly',paddingHorizontal:4}]}>
      <Button label="Stop" dark flat compact on={() => s.stop()}><View style={{height:13,width:13,backgroundColor:pale,borderRadius:2}} /></Button>
      {transport}
      <Button label={more ? 'Hide playback options' : 'Playback options'} dark flat compact on={() => setMore(!more)}>
        <Icon name={muted ? 'mute' : 'sound'} color={more || muted ? gold : pale} size={20} />
      </Button>
    </View> : <View style={[st.row, {paddingHorizontal:8,gap:2}]}>
      <Button label="Open VanaSync" on={open} dark flat fill>
        <View style={[st.row,{gap:9,width:'100%'}]}>
          <Cover key={t?.id} t={t} size={38} />
          <View style={st.flex}>
            <T numberOfLines={1} style={st.miniTitle}>{t?.title ?? 'VanaSync'}</T>
            <T numberOfLines={1} style={st.miniSub}>{t ? (s.status.loading ? 'Loading' : s.mode) + '  ·  ' + t.artist : 'Radio, albums & podcasts'}</T>
          </View>
        </View>
      </Button>
      {!t ? <Button label="Play VanaSync Radio" on={toggle} primary disabled={!s.ready || !s.pool.length}>
        <View style={[st.row,{gap:7}]}><View style={[st.triangle,{borderLeftColor:midnight}]} />{!tiny && <T style={st.cta}>{s.pool.length ? 'Play Radio' : 'No songs'}</T>}</View>
      </Button> : <>{!narrow && previous}{play}{next}{!narrow && mute}{moreButton}</>}
    </View>}
    {more && narrow && !expanded && !!t && <View style={[st.row,{justifyContent:'center'}]}>{previous}<T style={st.time}>Previous</T></View>}
  </LinearGradient>;
}

// place: the row's place on a page that lists a collection by volume; it only sets the number the row shows.
function Song({ t,s, on, index, place, remove, move, favorite }: Shared & { t:Track; on:()=>void; index?:number; place?:number; remove?:()=>void; move?:()=>void; favorite?:boolean }) {
  const [details,show] = useState(false);
  const [added,confirm] = useState(false);
  const selected = index == null ? t.id === s.current?.id : index === s.cursor;
  const liked = s.prefs.favorites.includes(t.id);
  const count = s.prefs.playlist.filter(id => id === t.id).length;
  return <View style={[st.track, selected && {backgroundColor:C.rowPressed}]}>
    <View style={st.row}>
      <Button label={t.source == null ? t.title + ' · Coming Soon' : 'Play ' + t.title} disabled={t.source == null} fill flat on={on}>
        <View style={[st.row,{width:'100%'}]}>
          <T style={[st.trackNo,selected && {color:C.accent}]}>{number(index != null ? index+1 : place != null ? place+1 : t.no)} ·</T>
          <View style={st.flex}>
            <T style={[st.trackTitle,selected && {color:C.accent}]}>{t.title}</T>
            {/* (2026-12-26) a bonus track says so beside its title: the words are a badge, never part of the title */}
            {t.bonus && <T style={[st.small,{color:C.accent}]}>Bonus Track</T>}
            {favorite && <T style={st.small}>{t.artist}</T>}
          </View>
        </View>
      </Button>
      {move && <Button label={'Move up '+t.title} on={move} flat compact><T style={st.step}>↑</T></Button>}
      {t.source == null ? <T style={[st.small,{paddingHorizontal:7}]}>Coming Soon</T> :
        remove ? <Button label={'Remove ' + t.title} on={remove} flat compact><Icon name="close" color={C.dim} size={15} /></Button> :
        <Button label={'Options for ' + t.title} on={() => show(!details)} flat compact>
          <Text style={{fontSize:16,color:liked || details ? C.accent : C.dim}}>{liked && !details ? '♥' : '•••'}</Text>
        </Button>}
    </View>
    {details && <View style={[st.flow,{padding:8}]}>
      <Button label={liked ? 'Unfavorite' : 'Favorite'} selected={liked} on={() => s.edit('favorites',t.id)} />
      <Button label={'Add to playlist' + (count ? ' ('+count+')' : '')} on={() => s.edit('playlist',t.id)} />
      {s.isMusic && <Button label={added && s.queue[s.cursor+1] === t.id ? 'Queued next' : 'Play next'} on={() => {s.playNext(t.id);confirm(true);}} />}
      {t.radio && <Button label={s.prefs.exclude.includes(t.id) ? 'Include in Radio' : 'Exclude from Radio'} on={() => s.edit('exclude',t.id)} />}
    </View>}
  </View>;
}
// Query the listening catalog, never the game's cue or promo pools.
function musicMatch(t:Track, words:string[]) {
  const normalize = (v:string) => v.toLowerCase().replace(/[’‘]/g,"'").replace(/[ø]/g,'o');
  const text = normalize([t.title, t.artist, t.album, t.actName, number(t.no), ...(t.aliases || [])].join(' '));
  return words.every(w => text.includes(normalize(w)));
}
function Albums({s}:Shared) {
  const [query,search] = useState('');
  const [list,pick] = useState<'Album'|'Favorites'|'Playlist'>('Album');
  const [record,select] = useState(() => albums.find(a => a.info.albumId === s.current?.albumId) ?? albums[0]);
  const librarySearch = list === 'Album' && query.trim().length > 0;
  const rows = list === 'Album' ? (librarySearch ? songs : record.tracks) :
    (list === 'Playlist' ? s.prefs.playlist : s.prefs.favorites).map(id => s.tracks.get(id)!);
  const words = query.trim().split(/\s+/);
  // Keep each playlist occurrence's original position, including duplicate songs.
  const results = rows.map((t,original) => ({t,original})).filter(({t}) => musicMatch(t,words));
  const available = results.filter(({t}) => t.source != null).map(({t}) => t);
  const auto = collectionQueue(available);
  // (2026-12-27, NØX) a manual-only track (Vol. XX's bonus) is out of Play all and Shuffle; the listener's own lists play it
  const ids = list === 'Album' && auto.length ? auto : available.map(t => t.id);
  const play = (t:Track, i:number) => {
    if (list !== 'Album') return s.start(list,ids,i);
    return ids.includes(t.id) ? s.start(list,ids,ids.indexOf(t.id)) : s.start(list,[t.id]);
  };
  // (2026-12-26) the heading a row is listed under on its collection's page: an album's act, or a battle volume.
  // A collection listed by volume numbers its rows by their place on the page (a song's own number never changes).
  const headingOf = (t:Track) => t.act ? 'ACT ' + t.act + '   /   ' + t.actName : t.section ?? '';
  let heading = '';
  return <View style={st.section}>
    <View style={st.flow}>
      {(['Album','Favorites','Playlist'] as const).map(k => <Button key={k} label={k === 'Playlist' ? 'My playlist' : k}
        selected={list === k} fill on={() => {pick(k); search('');}} />)}
    </View>
    {rows.length > 0 && <Field accessibilityLabel="Search music" placeholder={list === 'Album' ? 'Search all songs, artists or jobs' : 'Search this list'} value={query} onChangeText={search} />}
    {list === 'Album' && !librarySearch && <>
      <View style={[st.row,{justifyContent:'space-between'}]}>
        <T style={st.heading}>Collection</T>
        <T style={st.small}>{albums.length} releases  ·  {songs.length} songs</T>
      </View>
      <View style={st.shelves}>
        {albums.map(a => <Pressable key={a.info.albumId} accessibilityRole="button"
          accessibilityLabel={'Browse ' + a.info.album} accessibilityState={{selected:a === record}}
          onPress={() => select(a)} style={({pressed,focused}:any) => [st.albumCell,
            a === record && {borderColor:C.accent,backgroundColor:C.chipOn},
            focused && {borderColor:'#69C5FF'},pressed && {opacity:.75}]}>
          <Image source={a.info.art} resizeMode="cover" accessible={false} style={st.albumCover} />
          {a === record && <View style={st.tick}><Icon name="check" color={midnight} size={13} /></View>}
        </Pressable>)}
      </View>
      <View>
        <T style={[st.trackTitle,{fontSize:17}]}>{record.info.album}</T>
        <T style={st.small}>{record.info.artist}   ·   {available.length} of {record.tracks.length} available</T>
      </View>
    </>}
    {query.trim().length > 0 && <View style={st.row}>
      <T style={[st.small,st.flex]}>{results.length} {results.length === 1 ? 'match' : 'matches'}{librarySearch ? ' across all releases' : ''}</T>
      <Button label="Clear search" on={()=>search('')} />
    </View>}
    {ids.length ? <>
      <View style={st.flow}>
        <Button label={query.trim() ? 'Play matches' : 'Play all'} primary fill on={() => s.start(list,ids,s.prefs.shuffle ? Math.floor(Math.random()*ids.length) : 0)} />
        <Button label="Shuffle" selected={s.prefs.shuffle} on={() => s.configure({shuffle:!s.prefs.shuffle})} />
        <Button label="Repeat" selected={s.prefs.repeat} on={() => s.configure({repeat:!s.prefs.repeat})} />
      </View>
      <View>{results.map(({t,original},i) => {
        const own = list === 'Album' && !librarySearch ? headingOf(t) : '';
        const newHeading = !!own && own !== heading;
        heading = own;
        return <React.Fragment key={t.id + '-' + i}>
          {newHeading && <T style={st.act}>{own}</T>}
          <Song s={s} t={t} favorite={list !== 'Album' || librarySearch} on={() => play(t,i)}
            place={own && t.section ? i : undefined}
            move={list === 'Playlist' && original > 0 ? () => s.moveUp(original) : undefined}
            remove={list === 'Playlist' ? () => s.edit('playlist',t.id,original) : undefined} />
        </React.Fragment>;
      })}</View>
    </> : query.trim() ? <T style={st.small}>No tracks match this search.</T> : <T style={st.small}>Open a track’s options in Album to {list === 'Favorites' ? 'save it as a favorite.' : 'add it to your playlist.'}</T>}
  </View>;
}
function Radio({s}: Shared) {
  const p = s.prefs;
  const [editing,setEditing] = useState<string | null>(null);
  const [history,toggle] = useState(false);
  function adjust(label:string,value:number,min:number,max:number,change:(v:number)=>void) {
    return <View style={st.row}><T style={[st.flex, st.trackTitle]}>{label}</T>
      <Button label={'Fewer '+label} compact disabled={value <= min} on={() => change(value-1)}><T style={st.step}>−</T></Button>
      <T style={[st.trackTitle,{width:42,textAlign:'center'}]}>{value}</T>
      <Button label={'More '+label} compact disabled={value >= max} on={() => change(value+1)}><T style={st.step}>+</T></Button>
    </View>;
  }
  return <View style={st.section}>
    <View style={st.row}>
      <View style={st.flex}>
        <T style={st.heading}>Radio rotation</T>
        <T style={st.small}>{s.pool.length ? s.pool.length + (s.pool.length === 1 ? ' song' : ' songs   ·   Shuffled without repeats') : 'Include a song below to start Radio.'}</T>
      </View>
      {s.mode && s.mode !== 'Radio' && <Button label="Start Radio" primary disabled={!s.pool.length} on={() => s.start('Radio')} />}
    </View>
    {albums.filter(a => a.tracks.some(t => t.radio)).map(({ info, tracks }) => <View key={info.albumId} style={st.pane}>
      <View style={st.row}>
        <Cover t={info} size={60} />
        <View style={st.flex}>
          <T style={st.trackTitle}>{info.album}</T>
          <T style={st.small}>{info.artist}   ·   {tracks.filter(t => t.radio && !p.exclude.includes(t.id)).length}/{tracks.length} songs</T>
        </View>
      </View>
      <View style={st.flow}>
        <Button label={'Play ' + info.album} fill on={() => s.start('Album',tracks.map(t => t.id),0,true)}>
          <View style={st.row}><View style={[st.triangle,{borderLeftColor:C.chipText,borderLeftWidth:8,borderTopWidth:6,borderBottomWidth:6}]} />
            <T style={[st.buttonText,{flexShrink:1}]}>Play album</T></View>
        </Button>
        <Button label={editing === info.albumId ? 'Done' : 'Edit songs'} fill selected={editing === info.albumId}
          on={() => setEditing(editing === info.albumId ? null : info.albumId)} />
      </View>
      {(editing === info.albumId || !s.pool.length) && tracks.filter(t => t.radio && t.source != null).map(t => <View style={st.row} key={t.id}>
        <T style={[st.flex,st.trackTitle]}>{t.title}</T>
        <Button label={p.exclude.includes(t.id) ? 'Include' : 'Exclude'} on={() => s.edit('exclude',t.id)} />
      </View>)}
    </View>)}
    <View style={st.pane}>
      <View style={st.row}>
        <View style={st.flex}><T style={st.trackTitle}>Station commercials</T><T style={st.small}>{spots.length} spots   ·   Radio only</T></View>
        <Button label={p.commercials ? 'On' : 'Off'} selected={p.commercials} on={() => s.configure({commercials:!p.commercials})} />
      </View>
      {p.commercials && <>
        <T style={st.small}>Play one spot between songs after both limits are reached.</T>
        {adjust('Songs finished',p.minSongs,3,20,v => s.configure({minSongs:v}))}
        {adjust('Minutes heard',p.minMinutes,5,60,v => s.configure({minMinutes:v}))}
      </>}
    </View>
    {!!p.history.length && <Button label={history ? 'Hide listening history' : 'Listening history'} on={() => toggle(!history)} />}
    {history && p.history.slice().reverse().map((id,i) => <T key={i} style={st.small}>{musicLabel(s.tracks.get(id))}</T>)}
  </View>;
}
function Podcasts({s}:Shared) {
  const [show,set] = useState(true);
  return <View style={st.section}>
    <View style={st.row}>
      <View style={st.flex}><T style={st.heading}>Out of Sync podcast</T><T style={st.small}>{episodes.length} {episodes.length === 1 ? 'episode' : 'episodes'}   ·   No commercials</T></View>
      <Button label={show ? 'Collapse' : 'Episodes'} on={() => set(!show)} />
    </View>
    {show && episodes.map((t,i) => {
      const at = s.prefs.progress[t.id];
      const playing = t.id === s.current?.id;
      return <View key={t.id} style={st.pane}>
        <View style={[st.row,{alignItems:'flex-start'}]}>
          <Cover t={t} size={80} />
          <View style={st.flex}><T style={st.trackTitle}>{t.title}</T><T style={st.small}>{t.artist}</T></View>
        </View>
        {!playing ? <Button label={at ? 'Resume at ' + clock(at) : 'Play episode'} primary on={() => s.start('Podcasts',episodes.map(e => e.id),i)} /> :
        <View style={st.flow}>
          <Button label="Back 15s" disabled={!s.seekable} on={() => s.seek(s.status.position - 15)} fill />
          <Button label="Forward 15s" disabled={!s.seekable} on={() => s.seek(s.status.position + 15)} fill />
        </View>}
      </View>;
    })}
  </View>;
}
function Queue({s}:Shared) {
  return <View style={st.section}>
    <T style={st.heading}>{s.mode ? s.mode + ' queue' : 'Queue'}</T>
    {!s.mode && (s.prefs.lastQueue.length ? <>
      <T style={st.small}>Saved music queue   ·   {s.prefs.lastQueue.length} tracks</T>
      <Button label="Play saved queue" primary on={() => s.start('Playlist',s.prefs.lastQueue,s.prefs.lastIndex,true)} />
      {s.prefs.lastQueue.map((id,i) => <T key={i} style={st.trackTitle}>{number(i+1)}   {musicLabel(s.tracks.get(id))}</T>)}
    </> : <T style={st.small}>Play Radio, an album, a playlist or an episode to start a queue.</T>)}
    {s.mode === 'Radio' && <T style={st.small}>The next round shuffles automatically.</T>}
    {s.queue.map((id,i) => {
      const t = s.tracks.get(id)!;
      if (s.mode === 'Radio' && (i < s.cursor || !s.pool.includes(id))) return null;
      const active = i === s.cursor && s.current?.role !== 'spot';
      return <Button label={'Queue item '+(i+1)+' '+t.title} key={i} flat disabled={s.mode === 'Radio' && !active}
        on={() => { if (!active) s.jump(i); }}>
        <View style={[st.row,{width:'100%'}]}>
          <T style={st.trackNo}>{number(i+1)}</T><T style={[st.trackTitle,st.flex,active && {color:C.accent}]}>{musicLabel(t)}</T>
          {active && <T style={st.small}>Current</T>}
        </View>
      </Button>;
    })}
  </View>;
}

type DockProps = {expanded:boolean;open:()=>void;onPlaying?:(playing:boolean)=>void;showBar?:boolean;onShowBar?:(on:boolean)=>void};
function Dock({s, expanded, open, onPlaying, showBar=false, onShowBar}: Shared & DockProps) {
  useSyncExternalStore(s.subscribe, s.snapshot, s.snapshot);
  const motion = usePlayerMotion(expanded);
  const playing = s.status.playing;
  useEffect(() => {onPlaying?.(playing);},[onPlaying,playing]);
  const [page,set] = useState<Page>('Radio');
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const insets = useSafeAreaInsets();
  const {width,fontScale} = useWindowDimensions();
  const compact = width < 318 || fontScale > 1.15;
  if (!expanded && !showBar) return null;
  return <View style={[{paddingLeft:insets.left,paddingRight:insets.right,backgroundColor:C.menuBg},expanded && st.flex]}>
    {expanded && <>
      <View style={st.tabs}>
        {stations.map(p => <Pressable accessibilityRole="tab" accessibilityLabel={p} key={p} aria-selected={p===page}
          onPress={() => {set(p); scroll.current?.scrollTo({y:0,animated:false});}}
          accessibilityState={{selected:p===page}} style={[st.tab, compact && {flexBasis:'46%'}, page === p && {borderBottomColor:C.accent,backgroundColor:C.rowPressed}]}>
          <T style={[st.tabText, page === p && {color:C.accent}]}>{p}</T>
        </Pressable>)}
      </View>
      <ScrollView ref={scroll} style={st.flex} keyboardShouldPersistTaps="handled">
        <Now s={s} motion={motion} />
        {onShowBar && <Pressable accessibilityRole="switch" accessibilityLabel="Show mini-player"
          aria-checked={showBar} accessibilityState={{checked:showBar}} onPress={() => onShowBar(!showBar)}
          style={({pressed})=>[st.pinRow, pressed && {backgroundColor:C.rowPressed}]}>
          <T style={[st.trackTitle,st.flex]}>Show mini-player</T>
          <T style={[st.small, showBar && {color:C.accent}]}>{showBar ? 'On' : 'Off'}</T>
          <View style={[st.switchBar,showBar && {backgroundColor:C.chipOn,alignItems:'flex-end'}]}>
            <View style={[st.switchKnob,{backgroundColor:showBar ? C.chipOnText : C.menuText}]} />
          </View>
        </Pressable>}
        {s.ready && (page === 'Albums' ? <Albums s={s} /> : page === 'Radio' ? <Radio s={s} /> :
          page === 'Podcasts' ? <Podcasts s={s} /> : <Queue s={s} />)}
      </ScrollView>
    </>}
    <View {...(Platform.OS === 'web' && !expanded ? {onMouseDown: (e: MouseEvent) => {
      // Leave a recipe input focused while the listener clicks the mini controls.
      if (document.activeElement?.matches('input,textarea')) e.preventDefault();
    }} as any : {})}>
      <Controls s={s} expanded={expanded} open={open} motion={motion} />
    </View>
  </View>;
}

export default function VanaSync(props: DockProps) {
  const [session,setSession] = useState<Session | null>(null);
  useEffect(() => {
    let disposed = false;
    let writes = Promise.resolve();
    const s = new Session(catalog,createTransport,p => {
      const copy = JSON.parse(JSON.stringify(p));
      writes = writes.then(() => setJSON(STORE,copy));
    },reserveMusic);
    setSession(s);
    getJSON<Preferences | null>(STORE,null).then(raw => { if (!disposed) s.restore(raw); });
    const sub = AppState.addEventListener('change', state => { if (state !== 'active') s.flush(); });
    return () => {disposed = true; sub.remove(); s.dispose();};
  },[]);
  return session ? <Dock {...props} s={session} /> : null;
}

const st = StyleSheet.create({
  flex:{flex:1,minWidth:0,minHeight:0},
  row:{flexDirection:'row',alignItems:'center',gap:7},
  flow:{flexDirection:'row',alignItems:'center',gap:7,flexWrap:'wrap'},
  button:{minHeight:44,paddingHorizontal:10,paddingVertical:6,alignItems:'center',justifyContent:'center',
    backgroundColor:C.chipBg,borderWidth:1,borderColor:C.line,borderRadius:7},
  darkButton:{backgroundColor:'#1E3057',borderColor:'#52638C'},
  compact:{width:44,height:44,borderRadius:22,paddingHorizontal:0,paddingVertical:0},
  fill:{flex:1,minWidth:0,alignItems:'center',paddingHorizontal:4},
  flat:{backgroundColor:'transparent',borderColor:'transparent',paddingHorizontal:3,paddingVertical:3},
  selected:{backgroundColor:C.chipOn,borderColor:C.chipOnEdge},
  primary:{borderRadius:22,backgroundColor:gold,borderColor:'#FFEDBC'},
  focus:{borderColor:'#69C5FF',borderWidth:2},
  buttonText:{fontFamily:F.semi,fontSize:14,color:C.chipText,textAlign:'center'},
  hero:{padding:18,gap:16,minHeight:139,borderBottomWidth:1,borderColor:'#869ECB80'},
  sleeve:{alignSelf:'flex-start',backgroundColor:'#15234C',borderRadius:8,borderWidth:1,borderColor:'#FEE3AA',padding:1},
  signal:{height:16,alignItems:'center',flexDirection:'row',gap:2},
  source:{maxWidth:'38%',fontFamily:F.bold,fontSize:11,letterSpacing:.9,color:'#E7EEFF',
    paddingVertical:3,paddingHorizontal:8,backgroundColor:'rgba(4,14,43,.62)',borderRadius:5,borderColor:'#ABC2F666',borderWidth:1},
  miniRail:{position:'absolute',left:0,right:0,top:0,height:2,backgroundColor:'#788CAE44'},
  kicker:{fontSize:11,fontFamily:F.bold,letterSpacing:1.5},
  heroName:{fontSize:24,color:'#FFF6E3',fontFamily:F.bold,marginTop:4,textShadowColor:midnight,textShadowRadius:3,textShadowOffset:{width:0,height:1}},
  heroMeta:{fontSize:13.5,color:'#DFE8FC',fontFamily:F.semi,marginTop:5},
  dock:{borderTopWidth:1,borderTopColor:'#667CA7',paddingVertical:5},
  triangle:{width:0,height:0,borderTopWidth:8,borderBottomWidth:8,borderLeftWidth:11,borderTopColor:'transparent',borderBottomColor:'transparent',borderLeftColor:pale},
  stroke:{backgroundColor:pale,width:3},
  pause:{backgroundColor:midnight,height:16,width:5,borderRadius:1},
  big:{fontSize:21,color:pale},
  step:{fontSize:19,color:C.ink},
  error:{color:'#FFCEBE',fontSize:13,paddingHorizontal:14,paddingVertical:6},
  time:{fontSize:13,color:pale,fontFamily:F.semi},
  progress:{height:4,borderRadius:2,backgroundColor:'#46577D'},
  knob:{position:'absolute',width:10,height:10,borderRadius:5,backgroundColor:gold},
  miniTitle:{fontSize:15,color:'#FFF6E3',fontFamily:F.bold},
  miniSub:{fontSize:12,color:pale,marginTop:1},
  cta:{fontFamily:F.bold,fontSize:14,color:midnight},
  tabs:{flexDirection:'row',flexWrap:'wrap',borderBottomWidth:1,borderColor:C.line},
  tab:{flexGrow:1,flexBasis:0,alignItems:'center',justifyContent:'center',minHeight:43,borderBottomWidth:2,borderBottomColor:'transparent'},
  tabText:{fontFamily:F.semi,fontSize:13.5,color:C.menuSub},
  section:{padding:14,gap:12,paddingBottom:24},
  pinRow:{minHeight:46,paddingVertical:5,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:9,borderBottomWidth:1,borderColor:C.line},
  switchBar:{width:42,height:24,borderRadius:13,borderWidth:1,borderColor:C.chipOnEdge,backgroundColor:C.menuBg,padding:3},
  switchKnob:{width:16,height:16,borderRadius:8},
  shelves:{flexDirection:'row',flexWrap:'wrap',columnGap:'2%',rowGap:8},
  albumCell:{width:'23.5%',padding:2,backgroundColor:C.paneBg,borderRadius:8,borderWidth:2,borderColor:C.line},
  albumCover:{width:'100%',aspectRatio:1,borderRadius:4},
  tick:{position:'absolute',right:3,bottom:3,width:20,height:20,borderRadius:10,backgroundColor:gold,alignItems:'center',justifyContent:'center'},
  heading:{fontSize:18,fontFamily:C.titleFont,color:C.menuText},
  small:{fontSize:13,lineHeight:19,color:C.menuSub},
  pane:{padding:12,gap:11,borderColor:C.paneEdge,borderWidth:1,borderRadius:12,backgroundColor:C.paneBg},
  act:{fontFamily:F.bold,fontSize:13,letterSpacing:.7,color:C.accent,paddingTop:15,paddingBottom:6},
  track:{borderBottomWidth:1,borderColor:C.rowLine,paddingVertical:3},
  trackNo:{minWidth:27,fontSize:14,fontFamily:F.semi,color:C.dim},
  trackTitle:{fontSize:15,fontFamily:F.semi,color:C.ink},
});
