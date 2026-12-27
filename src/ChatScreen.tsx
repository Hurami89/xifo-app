// The Stinkshell chat room: sign in with a screen name, then the room ("Name says:" lines, who is in it, emoticons).
// (2026-11-26) The room's switches (sign out, sounds, filter, blocked) sit behind "More"; the rules fold away.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import { ART, Btn, C, F, Field, Icon, Pane, T, Win } from './ui';
import { TH } from './theme';
import { Line, Room } from './stink';
import { getJSON, setJSON } from './store';
import { cleanWords } from './filter';
import { Rich } from './emoticons';

const NAME_RE = /^[A-Za-z0-9_]{2,15}$/;
const MAX_LINES = 400;
type Status = 'connecting' | 'online' | 'offline';

export function buddyOf(screen: string) {
  if (screen.startsWith('website: ')) return ART.buddy.web;
  if (screen.startsWith('mobile: ')) return ART.buddy.phone;
  return ART.buddy.game;
}

function hcIcon(text: string) {
  if (text.includes('(Steel)')) return ART.hc.steel;
  if (text.includes('(Silver)')) return ART.hc.silver;
  if (text.includes('Randomized')) return ART.hc.random;
  return ART.hc.iron;
}

function useSounds(enabled: boolean) {
  const players = useRef<Record<string, AudioPlayer>>({});
  useEffect(() => {
    try {
      players.current = {
        open: createAudioPlayer(require('../assets/sounds/door-open.wav')),
        close: createAudioPlayer(require('../assets/sounds/door-close.wav')),
        msg: createAudioPlayer(require('../assets/sounds/message.wav')),
      };
    } catch {
      players.current = {};
    }
    return () => Object.values(players.current).forEach((p) => { try { p.remove(); } catch {} });
  }, []);
  return useCallback((name: 'open' | 'close' | 'msg') => {
    if (!enabled) return;
    const p = players.current[name];
    if (!p) return;
    try { p.seekTo(0); p.play(); } catch {}
  }, [enabled]);
}

function RoomHeader({ status }: { status?: Status }) {
  const statusLabel = status === 'online' ? 'Online' : status === 'connecting' ? 'Connecting…' : 'Offline';
  const dot = status === 'online' ? C.dotOn : status === 'connecting' ? C.gold : C.red;
  return (
    <View style={st.roomHeader}>
      <LinearGradient colors={C.name === 'dark' ? ['#1A344E', '#12253A'] : [C.btnGrad[0], C.winBg]}
        pointerEvents="none" style={StyleSheet.absoluteFill} />
      <View style={st.roomIdentity}>
        <View style={st.roomIcon} accessible={false} importantForAccessibility="no-hide-descendants">
          <Icon name="chat" size={20} color={C.accent} />
        </View>
        <T accessibilityRole="header" style={st.roomTitle}>Stinkshell</T>
      </View>
      {status ? (
        <View style={st.statusPill}>
          <View style={[st.dot, { backgroundColor: dot }]} />
          <T accessibilityLiveRegion="polite" style={st.roomStatus}>{statusLabel}</T>
        </View>
      ) : null}
    </View>
  );
}

export default function ChatScreen({ onCount }: { onCount?: (n: number | null) => void }) {
  const [name, setName] = useState('');
  const [signedOn, setSignedOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>('offline');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [people, setPeople] = useState<string[]>([]);
  const [showPeople, setShowPeople] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [text, setText] = useState('');
  const [blocked, setBlocked] = useState<string[]>([]);
  const [clean, setClean] = useState(true);
  const [sound, setSound] = useState(true);
  const [screen, setScreen] = useState('');
  const room = useRef<Room | null>(null);
  const list = useRef<FlatList<Line>>(null);
  const play = useSounds(sound);
  const playRef = useRef(play);
  playRef.current = play;
  const screenRef = useRef('');

  useEffect(() => {
    (async () => {
      setName(await getJSON('stink.name', ''));
      setBlocked(await getJSON<string[]>('stink.blocked', []));
      setClean(await getJSON('stink.clean', true));
      setSound(await getJSON('stink.sound', true));
    })();
    return () => room.current?.stop();
  }, []);

  useEffect(() => { onCount?.(signedOn ? people.length : null); }, [people, signedOn, onCount]);

  const signOn = async () => {
    const n = name.trim();
    if (!NAME_RE.test(n)) {
      setNote('Screen names are 2-15 letters, numbers or _ (no spaces).');
      return;
    }
    setBusy(true);
    setNote('');
    await setJSON('stink.name', n);
    setLines([]);
    const r = new Room(n, {
      onLines: (fresh) => {
        setLines((old) => [...old, ...fresh].slice(-MAX_LINES));
        const me = screenRef.current;
        for (const l of fresh) {
          if (l.kind === 'enter' && l.screen !== me) playRef.current('open');
          else if (l.kind === 'leave') playRef.current('close');
          else if (l.kind === 'say' && l.screen !== me) playRef.current('msg');
        }
      },
      onPeople: setPeople,
      onStatus: (s, why) => { setStatus(s); if (why) setNote(why); else if (s === 'online') setNote(''); },
      onError: (msg) => setNote(msg),
    });
    room.current = r;
    const ok = await r.start();
    setBusy(false);
    if (ok) {
      screenRef.current = r.screen;
      setScreen(r.screen);
      setSignedOn(true);
      playRef.current('open');
    }
  };

  const signOff = () => {
    room.current?.stop();
    room.current = null;
    setSignedOn(false);
    setStatus('offline');
    setPeople([]);
    playRef.current('close');
  };

  const send = async () => {
    const t = text.trim();
    if (!t || !room.current) return;
    setText('');
    const err = await room.current.say(t);
    if (err) setNote(err);
  };

  const saveBlocked = (next: string[]) => { setBlocked(next); setJSON('stink.blocked', next); };

  const askBlock = (who: string) => {
    if (!who || who === screen) return;
    const isBlocked = blocked.some((b) => b.toLowerCase() === who.toLowerCase());
    const go = () => saveBlocked(isBlocked ? blocked.filter((b) => b.toLowerCase() !== who.toLowerCase()) : [...blocked, who]);
    if (Platform.OS === 'web') return go();
    Alert.alert(who, isBlocked ? 'Show this person\'s messages again?' : 'Block this person? You stop seeing what they say (only you). To report someone, tell a moderator on the Discord.', [
      { text: 'Cancel', style: 'cancel' },
      { text: isBlocked ? 'Unblock' : 'Block', style: isBlocked ? 'default' : 'destructive', onPress: go },
    ]);
  };

  const shown = useMemo(() => {
    const hide = new Set(blocked.map((b) => b.toLowerCase()));
    return lines.filter((l) => !(l.screen && hide.has(l.screen.toLowerCase())));
  }, [lines, blocked]);

  // ------------------------------------------------------------------ sign-in card
  if (!signedOn) {
    return (
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.signScroll}>
        <Win title="" style={st.signCard} bodyStyle={st.cardBody}>
          <RoomHeader />
          <View style={st.signContent}>
            <T style={st.intro}>Chat with players in game, on xiforever.com and on phones.</T>
            <View style={st.form}>
              <T style={st.label}>Screen name</T>
              <Field accessibilityLabel="Screen name" boxStyle={st.field} style={st.fieldText}
                value={name} onChangeText={setName} placeholder="YourName" maxLength={15} autoCapitalize="none"
                onSubmitEditing={signOn} returnKeyType="go" />
              <T style={st.hint}>You'll show as <T style={st.screenPreview}>{Platform.OS === 'web' ? 'website' : 'mobile'}: {name.trim() || 'YourName'}</T>, so nobody can take a character's name.</T>
              {note ? <T style={st.err} accessibilityLiveRegion="polite">{note}</T> : null}
              <Btn primary wrap label={busy ? 'Signing in...' : 'Sign In'} onPress={signOn} disabled={busy} style={st.signButton} />
            </View>
            <Pressable onPress={() => setShowRules((v) => !v)} accessibilityRole="button" accessibilityLabel="Room rules"
              accessibilityState={{ expanded: showRules }} style={st.rulesToggle}>
              <T style={st.rulesLink}>Room rules {showRules ? '▴' : '▾'}</T>
            </Pressable>
            {showRules ? (
              <T style={st.rules}>
                {'• Be nice. No hate, no harassment, nothing gross.\n• Moderators can mute, kick and ban.\n• Long-press a name to block someone (only you stop seeing them).\n• Trouble with someone? Tell a moderator on the Discord.'}
              </T>
            ) : null}
          </View>
        </Win>
      </ScrollView>
    );
  }

  // ------------------------------------------------------------------ the room
  return (
    <KeyboardAvoidingView behavior="padding" style={st.keyboard}>
      <View style={st.wrap}>
        <Win title="" style={st.roomCard} bodyStyle={st.cardBody}>
          <RoomHeader status={status} />
          <View style={st.roomContent}>
            <View style={st.toolbar}>
              <View style={st.meRow}>
                <Image source={buddyOf(screen)} style={st.meAvatar} />
                <T style={st.meName} numberOfLines={1}>{screen}</T>
              </View>
              <View style={st.toolbarActions}>
                <Btn small wrap label={`People (${people.length})`} active={showPeople} onPress={() => setShowPeople((v) => !v)} />
                <Btn small wrap label="More" active={showMore} onPress={() => setShowMore((v) => !v)} />
              </View>
            </View>
            {showMore ? (
              <View style={st.moreRow}>
                <Btn small wrap label="Sign Out" onPress={signOff} />
                <Btn small wrap label={sound ? 'Sounds: On' : 'Sounds: Off'} onPress={() => { setSound(!sound); setJSON('stink.sound', !sound); }} />
                <Btn small wrap label={clean ? 'Filter: On' : 'Filter: Off'} onPress={() => { setClean(!clean); setJSON('stink.clean', !clean); }} />
                {blocked.length > 0 && <Btn small wrap label={`Blocked (${blocked.length})`} onPress={() => {
                  if (Platform.OS === 'web') return saveBlocked([]);
                  Alert.alert('Blocked', blocked.join(', '), [{ text: 'Close' }, { text: 'Unblock all', onPress: () => saveBlocked([]) }]);
                }} />}
              </View>
            ) : null}
            {note ? <T style={st.err} accessibilityLiveRegion="polite" numberOfLines={2}>{note}</T> : null}
            {showPeople ? (
              <Pane style={st.people}>
                <ScrollView contentContainerStyle={st.peopleIn}>
                  {people.map((item) => (
                    <Pressable key={item} accessibilityRole="button" accessibilityLabel={item} accessibilityHint="Adds this name to your message"
                      onLongPress={() => askBlock(item)} onPress={() => setText((t) => t + item.replace(/^(website|mobile): /, '') + ' ')}
                      style={({ pressed }) => [st.person, pressed && st.personPressed]}>
                      <Image source={buddyOf(item)} style={st.personAvatar} />
                      <T style={[st.personName, item === screen && st.ownName]} numberOfLines={1}>{item}</T>
                    </Pressable>
                  ))}
                </ScrollView>
              </Pane>
            ) : null}
            <Pane style={st.transcript}>
              <FlatList
                ref={list}
                data={shown}
                keyExtractor={(l) => String(l.seq)}
                renderItem={({ item, index }) => (
                  <ChatLine line={item} prev={shown[index - 1]} me={screen} clean={clean} onName={askBlock} />
                )}
                contentContainerStyle={st.transcriptContent}
                onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
                ListEmptyComponent={<T style={st.empty}>You have entered the room. Say hi!</T>}
              />
            </Pane>
            <View style={st.inputRow}>
              <Field accessibilityLabel="Message" boxStyle={[st.field, st.composerField]} style={st.fieldText}
                value={text} onChangeText={setText} placeholder="Type a message... :)"
                maxLength={200} onSubmitEditing={send} returnKeyType="send" submitBehavior="submit" />
              <Btn primary wrap label="Send" onPress={send} />
            </View>
          </View>
        </Win>
      </View>
    </KeyboardAvoidingView>
  );
}

const ChatLine = React.memo(function ChatLine({ line, prev, me, clean, onName }: {
  line: Line; prev?: Line; me: string; clean: boolean; onName: (who: string) => void;
}) {
  const body = clean ? cleanWords(line.text) : line.text;
  if (line.kind === 'say' && TH.chatMode === 'ffxi') {
    // Final Fantasy XI's linkshell chat: <Name> text, in the linkshell's green
    return (
      <Text style={[st.lsLine, line.screen === me && st.ownLine]}>
        <Text style={[st.lsName, line.screen === me && st.ownName]} onLongPress={() => onName(line.screen)}>{'<' + line.screen + '> '}</Text>
        <Rich text={body} style={st.lsText} />
      </Text>
    );
  }
  if (line.kind === 'say' && TH.chatMode === 'online') {
    // the 2003 online-service chat room: ScreenName: text, your own name red, everyone else's blue
    return (
      <Text style={[st.olLine, line.screen === me && st.ownLine]}>
        <Text style={[st.olName, { color: line.screen === me ? C.me : C.other }]} onLongPress={() => onName(line.screen)}>{line.screen}: </Text>
        <Rich text={body} style={st.olText} />
      </Text>
    );
  }
  if (line.kind === 'say') {
    const sameAsBefore = prev && prev.kind === 'say' && prev.screen === line.screen && line.t - prev.t < 120;
    return (
      <View style={[st.messageGroup, !sameAsBefore && st.newGroup, line.screen === me && st.ownLine]}>
        {!sameAsBefore && (
          <Pressable onLongPress={() => onName(line.screen)} style={st.saysRow}>
            <Image source={buddyOf(line.screen)} style={st.personAvatar} />
            <Text style={[st.says, line.screen === me && st.ownName]}>{line.screen} says:</Text>
          </Pressable>
        )}
        <Rich text={body} style={st.msg} />
      </View>
    );
  }
  if (line.kind === 'enter' || line.kind === 'leave') {
    return (
      <View style={st.evRow}>
        <Image source={buddyOf(line.screen)} style={{ width: 14, height: 14, opacity: line.kind === 'leave' ? 0.4 : 1 }} />
        <T style={[st.ev, line.kind === 'leave' && st.systemColor]}>{body}</T>
      </View>
    );
  }
  if (line.kind === 'hardcore') {
    return (
      <View style={st.hcRow}>
        <Image source={hcIcon(line.text)} style={{ width: 26, height: 26 }} />
        <T style={st.hc}>{body}</T>
      </View>
    );
  }
  return <T style={st.sys}>{body}</T>;
});

const st = StyleSheet.create({
  keyboard: { flex: 1, minHeight: 0 },
  wrap: { flex: 1, minHeight: 0, padding: 10, alignItems: 'center' },
  signScroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  signCard: { width: '100%', maxWidth: 520 },
  roomCard: { flex: 1, minHeight: 0, width: '100%', maxWidth: 960 },
  cardBody: { minHeight: 0, padding: 0 },
  roomHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.paneEdge },
  roomIdentity: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%', gap: 10 },
  roomIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
    borderColor: C.heroEdge, borderRadius: 8, backgroundColor: C.fieldBg },
  roomTitle: { flexShrink: 1, color: C.accent, fontFamily: C.titleFont, fontSize: 21 },
  statusPill: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, maxWidth: '100%',
    borderWidth: 1, borderColor: C.paneEdge, borderRadius: 20, paddingVertical: 4, paddingHorizontal: 9, backgroundColor: C.boxBg },
  roomStatus: { flexShrink: 1, fontFamily: F.semi, fontSize: 12.5, color: C.ink },
  dot: { width: 8, height: 8, borderRadius: 4 },
  signContent: { padding: 16, gap: 14 },
  intro: { fontSize: 15, lineHeight: 21, color: C.dim },
  form: { gap: 7 },
  label: { fontFamily: F.semi, fontSize: 14 },
  hint: { fontSize: 13, lineHeight: 18, color: C.dim },
  screenPreview: { fontFamily: F.bold, fontSize: 13, color: C.ink },
  signButton: { alignSelf: 'flex-start', minWidth: 128, marginTop: 3 },
  err: { color: C.err, fontSize: 13, lineHeight: 18 },
  rulesToggle: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 36, paddingTop: 5 },
  rules: { fontSize: 13.5, lineHeight: 20, color: C.dim },
  rulesLink: { fontSize: 13.5, color: C.link, fontFamily: F.semi },
  roomContent: { flex: 1, minHeight: 0, padding: 9, gap: 8 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  toolbarActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  moreRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, borderTopWidth: 1, borderTopColor: C.rowLine, paddingTop: 8 },
  meRow: { flexDirection: 'row', alignItems: 'center', minWidth: 120, flexGrow: 1, flexShrink: 1, gap: 7 },
  meAvatar: { width: 25, height: 25 },
  meName: { flexShrink: 1, fontFamily: F.bold, fontSize: 14, color: C.ink },
  ownName: { color: C.me },
  transcript: { flex: 1, minHeight: 0, borderWidth: 1, borderColor: C.paneEdge },
  transcriptContent: { paddingHorizontal: 9, paddingVertical: 8 },
  empty: { color: C.dim, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 12, paddingHorizontal: 8 },
  messageGroup: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  newGroup: { marginTop: 6 },
  ownLine: { backgroundColor: C.name === 'aero' ? C.rowPressed : C.barOnBg },
  saysRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  says: { flexShrink: 1, fontFamily: F.semi, fontSize: 13, color: C.dim },
  msg: { fontFamily: F.reg, fontSize: 15.5, lineHeight: 22, color: C.ink, marginLeft: 22 },
  evRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5, paddingHorizontal: 6, paddingVertical: 3 },
  ev: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: C.enter, fontStyle: 'italic' },
  systemColor: { color: C.system },
  sys: { color: C.system, fontStyle: 'italic', fontSize: 13, lineHeight: 18, marginTop: 5, paddingHorizontal: 6 },
  hcRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, padding: 6, backgroundColor: C.hcBg,
    borderRadius: 6, borderWidth: 1, borderColor: C.hcEdge },
  lsLine: { fontSize: 15, lineHeight: 22, paddingVertical: 3, paddingHorizontal: 6, borderRadius: 5 },
  olLine: { fontFamily: F.reg, fontSize: 14.5, lineHeight: 21, paddingVertical: 3, paddingHorizontal: 6, borderRadius: 5 },
  olName: { fontFamily: F.bold },
  olText: { color: C.chatSay, fontFamily: F.reg, fontSize: 14.5 },
  lsName: { color: C.chatSay, fontFamily: F.semi },
  lsText: { color: C.chatSay, fontFamily: F.reg, fontSize: 15, lineHeight: 21 },
  hc: { flex: 1, color: C.hardcore, fontFamily: F.semi, fontSize: 14 },
  people: { maxHeight: 112, borderWidth: 1, borderColor: C.paneEdge },
  peopleIn: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', paddingVertical: 5, paddingHorizontal: 8,
    borderRadius: 12, borderWidth: 1, borderColor: C.boxEdge, backgroundColor: C.boxBg },
  personPressed: { backgroundColor: C.rowPressed },
  personAvatar: { width: 16, height: 16 },
  personName: { flexShrink: 1, fontSize: 13.5 },
  inputRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  field: { borderRadius: 8 },
  fieldText: { minHeight: 38, paddingHorizontal: 10 },
  composerField: { flex: 1, minWidth: 132 },
});
