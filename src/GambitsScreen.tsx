// PLAY > Gambits and ME > Squad > Gambits (2026-12-18, Hurami: "a Gambits section in the app that connects and works exactly like the
// Gambits in the add-on, so players can edit their Gambits in the app, with cross save").
// It IS the add-on: the page on xiforever.com (/armory/gambits/, the armory's static/gambits) runs the Gambits add-on's
// own files and draws its window; what the add-on would type into the game's chat goes through the hub and the
// launcher to the player's own game, so a Rule Set saved here is saved in the game, and the other way round.
// Shown in a WebView on the phone and an iframe on the web and PC app, so it follows the add-on without an app release.
// The paired phone's key goes in the address's #fragment (never sent to the server in a request line).
import React, { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { phoneKey, siteUrl } from './armory';
import { Btn, T, Win } from './ui';

let NativeWebView: any = null;
if (Platform.OS !== 'web') {
  try {
    NativeWebView = require('react-native-webview').WebView;
  } catch {
    NativeWebView = null;
  }
}

// char: whose Rule Sets; left out (the Play tab's tile), the page takes the character that is in game, or asks
export function GambitsPage({ char = '' }: { char?: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let live = true;
    (async () => {
      const site = await siteUrl();
      const key = await phoneKey();
      if (live) setUrl(`${site}/armory/gambits/#k=${key}` + (char ? `&c=${encodeURIComponent(char)}` : ''));
    })();
    return () => { live = false; };
  }, [char]);

  if (!url) return null;
  if (Platform.OS === 'web') {
    return (
      <View style={st.fill}>
        {React.createElement('iframe', {
          src: url, title: 'Gambits', allow: 'clipboard-write; clipboard-read',
          style: { border: 0, width: '100%', height: '100%', background: '#171012' },
        })}
      </View>
    );
  }
  if (!NativeWebView) {
    return (
      <View style={st.pad}>
        <Win title="Gambits"><T style={st.p}>This version of the app can't show Gambits. Update the app.</T></Win>
      </View>
    );
  }
  return (
    <View style={st.fill}>
      <NativeWebView
        source={{ uri: url }}
        style={st.fill}
        originWhitelist={['https://*']}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        overScrollMode="never"
        bounces={false}
        backgroundColor="#171012"
      />
    </View>
  );
}

// The button on the Squad page and the full-screen Gambits window it opens.
export default function GambitsButton({ char }: { char: string }) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <>
      <Win title="Gambits (test)" style={{ marginBottom: 12 }}>
        <T style={st.p}>A test, so expect rough edges. Your squad's Rule Sets, the same window as /gambits in game. Loading and saving need {char} logged in on your own world on your PC, with the launcher open; it does not work on The Hub or a friend's world yet. Turn your phone sideways for more room.</T>
        <View style={st.row}><Btn primary label="Open Gambits" onPress={() => setOpen(true)} /></View>
      </Win>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)} supportedOrientations={['portrait', 'landscape']}>
        <View style={[st.fill, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
          <View style={st.head}>
            <T style={st.title}>Gambits: {char}</T>
            <Btn small label="Close" onPress={() => setOpen(false)} />
          </View>
          {open ? <GambitsPage char={char} /> : null}
        </View>
      </Modal>
    </>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#171012' },
  pad: { padding: 10 },
  p: { fontSize: 14.5, lineHeight: 21 },
  row: { flexDirection: 'row', marginTop: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#241a1d' },
  title: { fontSize: 15, color: '#f0d9d5' },
});
