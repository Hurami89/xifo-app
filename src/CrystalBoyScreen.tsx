// PLAY > Crystal Boy (2026-12-14, Hurami: "the Crystal Boy games in the app, with cross-save"): the goblin handheld
// with its own buttons, playing the Recollections the character owns (Forever XI Duel, Flappy Moogle, Forever Folk).
// The player itself is a page on xiforever.com (/armory/cb/, the armory's static/cb: binjgb, the games and the shell),
// shown here in a WebView on the phone and an iframe on the web and PC app, so it updates without a new app release.
// The paired phone's key goes in the address's #fragment (never sent to the server in a request line); the page then
// asks the armory for the character's Crystal Boy, its saves and play time, and sends new saves back (crystalboy_hub.py).
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { phoneKey, siteUrl } from './armory';
import { T, Win } from './ui';

let NativeWebView: any = null;
if (Platform.OS !== 'web') {
  try {
    NativeWebView = require('react-native-webview').WebView;
  } catch {
    NativeWebView = null;
  }
}

export default function CrystalBoyScreen({ active }: { active: boolean }) {
  const [url, setUrl] = useState('');
  const web = useRef<any>(null);
  const frame = useRef<any>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const site = await siteUrl();
      const key = await phoneKey();
      if (live) setUrl(`${site}/armory/cb/#k=${key}`);
    })();
    return () => { live = false; };
  }, []);

  // leaving the screen pauses the game and sends its save and play time
  useEffect(() => {
    if (active) return;
    try {
      if (Platform.OS === 'web') frame.current?.contentWindow?.postMessage('cb:pause', '*');
      else web.current?.injectJavaScript("window.postMessage('cb:pause', '*'); true;");
    } catch { /* not loaded yet */ }
  }, [active]);

  if (!url) return null;
  if (Platform.OS === 'web') {
    return (
      <View style={st.fill}>
        {React.createElement('iframe', {
          ref: frame, src: url, title: 'Crystal Boy', allow: 'autoplay; gamepad',
          style: { border: 0, width: '100%', height: '100%', background: '#0c1626' },
        })}
      </View>
    );
  }
  if (!NativeWebView) {
    return (
      <View style={st.pad}>
        <Win title="Crystal Boy"><T style={st.p}>This version of the app can't show the Crystal Boy. Update the app.</T></Win>
      </View>
    );
  }
  return (
    <View style={st.fill}>
      <NativeWebView
        ref={web}
        source={{ uri: url }}
        style={st.fill}
        originWhitelist={['https://*']}
        javaScriptEnabled
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        setSupportMultipleWindows={false}
        overScrollMode="never"
        bounces={false}
        backgroundColor="#0c1626"
      />
    </View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#0c1626' },
  pad: { padding: 10 },
  p: { fontSize: 14.5, lineHeight: 21 },
});
