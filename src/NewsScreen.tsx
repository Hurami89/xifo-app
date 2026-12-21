// HOME (2026-11-26, before: NEWS as a 2004 web portal): the rotating banner, the newest version with the start of its
// patch notes, who is in the chat room, The Hub, the hardcore hall when it has news, a few links, and a note when a
// newer version of this app is out.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import Vista from './Vista';
import { ART, Btn, C, F, Icon, Pic, T, Win } from './ui';
import Markdown from './Markdown';
import { announcements, health, Line } from './stink';
import { appReleasesApi, getJSON, LINKS, setJSON } from './store';
import { installUpdate } from './update';

const APP_VERSION = Constants.expoConfig?.version || '1.0.0';

type Release = { tag: string; date: string; url: string };

async function getText(url: string, ms = 10000): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' } });
    clearTimeout(t);
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

function newestNotes(md: string): { title: string; body: string } | null {
  const start = md.search(/^## /m);
  if (start < 0) return null;
  const rest = md.slice(start);
  const next = rest.slice(3).search(/^## /m);
  const section = next < 0 ? rest : rest.slice(0, next + 3);
  const [first, ...body] = section.split('\n');
  return { title: first.replace(/^##\s*/, ''), body: body.join('\n').trim().slice(0, 6000) };
}

const newer = (a: string, b: string) => {
  const pa = a.replace(/^v/, '').split('.').map(Number);
  const pb = b.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};

export default function NewsScreen({ goChat, goWiki, top, active = true, gallery = C.name === 'dark' }: {
  goChat: () => void; goWiki: () => void; top?: React.ReactNode; active?: boolean; gallery?: boolean;
}) {
  const [release, setRelease] = useState<Release | null>(null);
  const [notes, setNotes] = useState<{ title: string; body: string } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [people, setPeople] = useState<number | null>(null);
  const [hc, setHc] = useState<Line[]>([]);
  const [appUpdate, setAppUpdate] = useState<{ tag: string; url: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState('');   // (2026-11-29) the in-app update's progress

  const [cachedRelease, setCachedRelease] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const cached = await getJSON<{ release: Release | null; notes: typeof notes }>('news.cache', { release: null, notes: null });
    if (cached.release) { setRelease(cached.release); setCachedRelease(true); }
    if (cached.notes) setNotes(cached.notes);
    const [rel, md, count, lines, app] = await Promise.all([
      getText(LINKS.kitReleases), getText(LINKS.patchNotes), health(), announcements(0), getText(appReleasesApi()),
    ]);
    let r = cached.release;
    try {
      const list = JSON.parse(rel || '[]');
      const full = Array.isArray(list) ? list.find((x: any) => !x.prerelease && !x.draft) : null;
      if (full) r = { tag: full.tag_name, date: (full.published_at || '').slice(0, 10), url: full.html_url };
    } catch {}
    const n = md ? newestNotes(md) : cached.notes;
    setCachedRelease(!!r && r === cached.release);
    setRelease(r);
    setNotes(n);
    setPeople(count);
    setHc(lines.slice(-8).reverse());
    try {
      const a = JSON.parse(app || 'null');
      const apk = a?.assets?.find((x: any) => String(x.name).endsWith('.apk'));
      if (Platform.OS !== 'web' && a?.tag_name && newer(a.tag_name, APP_VERSION)) setAppUpdate({ tag: a.tag_name, url: apk?.browser_download_url || a.html_url });
    } catch {}
    setJSON('news.cache', { release: r, notes: n });
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const open = (url: string) => Linking.openURL(url).catch(() => {});
  // the first few notes, two lines each, until "Read the patch notes" opens all of them
  const first = useMemo(() => (notes ? notes.body.split('\n').map((l) => l.match(/^\s*[-*•]\s+(.*)$/)?.[1] || '')
    .filter(Boolean).slice(0, 3).map((l) => l.replace(/\*\*|`/g, '')) : []), [notes]);

  return (
    <ScrollView contentContainerStyle={st.wrap} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.onWall} />}>
      <Vista active={active} gallery={gallery} />
      {top}
      {appUpdate && (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!updating }} disabled={!!updating}
          onPress={() => installUpdate(appUpdate, setUpdating)} style={st.infoBar}>
          <T style={st.infoText}>{updating || `Update the XIFO app to ${appUpdate.tag} ›`}</T>
        </Pressable>
      )}

      <Win title="" style={st.box} bodyStyle={st.flush}>
        <Pressable onPress={goChat} accessibilityRole="button" accessibilityHint="Open Stinkshell chat"
          style={({ pressed }) => [st.chat, pressed && st.pressed]}>
          <View style={st.buddy}>
            <Icon name="chat" color={C.accent} size={22} />
            <View style={[st.live, { backgroundColor: people ? C.dotOn : C.dotOff }]} />
          </View>
          <View style={st.fill}>
            <T style={st.label}>Stinkshell chat</T>
            <T style={st.muted}>
              {people == null ? (loading ? 'Checking the room…' : 'Room status unavailable')
                : people === 1 ? '1 person in the room' : `${people} people in the room`}
            </T>
          </View>
          <T style={st.more}>Join ›</T>
        </Pressable>
      </Win>

      <Win title="What's new" style={st.box} bodyStyle={st.notesBody}>
        <View style={st.relRow}>
          <View style={st.version}>
            <T style={st.relTag}>{release ? `Kit ${release.tag}` : 'Game kit'}</T>
            {release?.date ? <T style={st.muted}>{cachedRelease ? 'Saved · ' : ''}{release.date}</T> : null}
          </View>
          <Btn primary wrap label="Download" onPress={() => open(LINKS.download)} style={st.download} />
        </View>
        {notes ? (
          <>
            {showAll ? <Markdown text={notes.body} /> : first.length ? first.map((line, i) => (
              <View key={i} style={st.note}>
                <View style={st.gem} />
                <T style={st.noteText} numberOfLines={2}>{line}</T>
              </View>
            )) : <T style={st.noteText} numberOfLines={3}>{notes.body.replace(/[*#`]/g, '').trim()}</T>}
            <Pressable onPress={() => setShowAll(!showAll)} accessibilityRole="button"
              accessibilityState={{ expanded: showAll }} style={({ pressed }) => [st.read, pressed && st.pressed]}>
              <T style={st.more}>{showAll ? 'Show less' : 'Read the patch notes ›'}</T>
            </Pressable>
          </>
        ) : (
          <T style={[st.muted, { marginBottom: 10 }]}>{loading ? 'Loading patch notes…' : "Patch notes show here when you're online."}</T>
        )}
      </Win>

      <Win title="" style={st.box} bodyStyle={st.flush}>
        <Pressable onPress={goWiki} accessibilityRole="button" accessibilityLabel="The Hub guide" accessibilityHint="Open the wiki">
          <Pic source={ART.hub} ratio={4} />
          <View style={st.hub}>
            <T style={[st.muted, st.fill]}>In the launcher, choose Co-op › The Hub › Visit.</T>
            <T style={st.more}>Guide ›</T>
          </View>
        </Pressable>
      </Win>

      {hc.length ? (
        <Win title="Hall of Hardcore" style={st.box} bodyStyle={st.flush}>
          {hc.map((l) => (
            <View key={l.seq} style={st.hcRow}>
              <Image accessible={false} source={l.text.includes('(Steel)') ? ART.hc.steel : l.text.includes('(Silver)') ? ART.hc.silver : l.text.includes('Randomized') ? ART.hc.random : ART.hc.iron} style={{ width: 26, height: 26 }} />
              <T style={st.hcText}>{l.text}</T>
            </View>
          ))}
        </Win>
      ) : null}

      <View style={st.links}>
        <Btn small wrap label="Discord" onPress={() => open(LINKS.discord)} style={st.link} />
        <Btn small wrap label="Twitch" onPress={() => open(LINKS.twitch)} style={st.link} />
        <Btn small wrap label="GitHub" onPress={() => open(LINKS.github)} style={st.link} />
        <Btn small wrap label="Website" onPress={() => open(LINKS.website)} style={st.link} />
      </View>

      <T style={st.footer}>XIFO app {APP_VERSION}. An unofficial fan project, not affiliated with Square Enix.{'\n'}FINAL FANTASY XI © SQUARE ENIX CO., LTD.</T>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 10, paddingBottom: 22 },
  infoBar: { justifyContent: 'center', backgroundColor: C.noteBg, borderWidth: 1, borderColor: C.noteEdge, borderRadius: 5, padding: 10, minHeight: 44, marginBottom: 10 },
  infoText: { fontFamily: F.semi, fontSize: 14, color: C.noteText },
  box: { marginBottom: 10 },
  flush: { padding: 0 },
  fill: { flex: 1, minWidth: 0 },
  pressed: { backgroundColor: C.rowPressed },
  chat: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, minHeight: 52 },
  buddy: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center', borderRadius: 6, borderWidth: 1, borderColor: C.paneEdge, backgroundColor: C.paneBg },
  live: { position: 'absolute', bottom: -3, right: -3, width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: C.winBg },
  label: { fontFamily: F.bold, fontSize: 15 },
  muted: { color: C.dim, fontSize: 13 },
  more: { fontFamily: F.semi, fontSize: 14.5, color: C.link, maxWidth: '100%' },
  notesBody: { paddingHorizontal: 12, paddingBottom: 0 },
  relRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 10 },
  version: { flexGrow: 1, flexBasis: 130, minWidth: 0 },
  relTag: { fontFamily: F.bold, fontSize: 18, color: C.accent },
  download: { minHeight: 44, maxWidth: '100%' },
  note: { flexDirection: 'row', paddingVertical: 3 },
  gem: { width: 5, height: 5, backgroundColor: C.accent, marginTop: 7, marginLeft: 2, marginRight: 10, transform: [{ rotate: '45deg' }] },
  noteText: { flexShrink: 1, fontSize: 14, lineHeight: 19 },
  read: { marginTop: 5, minHeight: 44, justifyContent: 'center', borderTopWidth: 1, borderTopColor: C.rowLine },
  hub: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingVertical: 8, paddingHorizontal: 12 },
  hcRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.rowLine },
  hcText: { flex: 1, color: C.hardcore, fontSize: 13.5 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  link: { flexGrow: 1, flexBasis: 84, minHeight: 44 },
  footer: { textAlign: 'center', fontSize: 11.5, lineHeight: 16, color: C.onWall, textShadowColor: C.onWallShadow, textShadowRadius: 3 },
});
