// (2026-12-23) "Use offline" in Settings, and the install offer on the home page, for the web app and the Windows /
// Linux app (src/offline.ts). Nothing is shown on Android: the APK has everything inside it already.
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Btn, F, Icon, T } from './ui';
import { TH } from './theme';
import { bannerDone, bannerWanted, forgetMedia, installApp, mb, saveAllMedia, useOffline } from './offline';

const WEB = Platform.OS === 'web';

/** Settings > Use offline. `head` and `text` are the Settings sheet's own styles. */
export function OfflineSettings({ head, text }: { head: any; text: any }) {
  const s = useOffline();
  const [note, setNote] = useState('');
  if (!WEB) return null;
  const where = s.desktopApp ? 'This app' : s.installed ? 'The installed app' : 'This page';
  const allSaved = s.mediaAll > 0 && s.media === s.mediaAll;
  const install = async () => {
    const shown = await installApp();
    if (!shown) setNote(s.how);
  };
  return (
    <View>
      <T style={head}>Use offline</T>
      {!s.supported ? (
        <T style={text}>This browser can't keep the app for offline use. Open xiforever.com/app in Chrome, Edge or Safari, or install the Windows or Linux app.</T>
      ) : (
        <>
          <View style={st.line}>
            {s.ready ? <Icon name="check" size={15} color={TH.accent} /> : null}
            <T style={[text, st.grow]}>
              {s.ready ? `${where} opens without internet. Your characters, the market and your crafting show what they last saw, and catches and orders wait to be sent.`
                : 'Getting the app ready to open without internet...'}
            </T>
          </View>
          {s.imagesAll > 0 && s.images < s.imagesAll ? (
            <T style={text}>Pictures saved: {s.images} of {s.imagesAll}. The rest come in the background.</T>
          ) : null}
          <T style={[text, { marginTop: 6 }]}>
            {s.mediaAll === 0 ? 'Music and sounds: checking...'
              : allSaved ? `All music and sounds are saved here (${mb(s.bytesAll)}).`
              : `Music and sounds saved: ${s.media} of ${s.mediaAll} (${mb(s.bytesHave)} of ${mb(s.bytesAll)}). A song you play online is kept too.`}
          </T>
          {s.saving ? <T style={[text, { color: TH.accent }]}>Saving: {s.progress || '...'}. You can keep using the app.</T> : null}
          <View style={st.buttons}>
            {!allSaved ? <Btn small primary={!s.saving} disabled={s.saving || !s.ready} label={s.saving ? 'Saving...' : `Save all music (${mb(Math.max(0, s.bytesAll - s.bytesHave))})`}
              onPress={saveAllMedia} /> : null}
            {s.media > 0 && !s.saving ? <Btn small label="Remove saved music" onPress={forgetMedia} /> : null}
          </View>
        </>
      )}
      {!s.installed ? (
        <View style={{ marginTop: 10 }}>
          <T style={text}>Install XIFO on this computer or phone: it gets its own icon and window, and opens offline.</T>
          <View style={st.buttons}>
            <Btn small primary={s.installable} label="Install XIFO" onPress={install} />
          </View>
          {note ? <T style={[text, { color: TH.accent, marginTop: 4 }]}>{note}</T> : null}
        </View>
      ) : null}
    </View>
  );
}

/** The offer on the home page, once: install the app, or not now. */
export function InstallBanner() {
  const s = useOffline();
  const [want, setWant] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { if (WEB) bannerWanted().then(setWant); }, []);
  if (!WEB || !want || s.installed) return null;
  const close = () => { bannerDone(); setWant(false); };
  const install = async () => {
    const shown = await installApp();
    if (shown) close(); else setNote(s.how);
  };
  return (
    <View style={st.banner}>
      <View style={st.grow}>
        <T style={st.bTitle}>Keep XIFO on this device</T>
        <T style={st.bText}>Install it to get its own window and icon. It opens without internet, and your music can be saved for offline too.</T>
        {note ? <T style={[st.bText, { color: TH.accent, marginTop: 4 }]}>{note}</T> : null}
        <View style={st.buttons}>
          <Btn small primary label="Install" onPress={install} />
          <Btn small label="Not now" onPress={close} />
        </View>
      </View>
      <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
        <Icon name="close" size={16} color={TH.dim} />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  grow: { flex: 1 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 14, padding: 12, borderRadius: 8,
    borderWidth: 1, borderColor: TH.paneEdge, backgroundColor: TH.winBg },
  bTitle: { fontFamily: F.bold, fontSize: 15, color: TH.menuText, marginBottom: 2 },
  bText: { fontSize: 13.5, lineHeight: 19, color: TH.menuSub },
});
