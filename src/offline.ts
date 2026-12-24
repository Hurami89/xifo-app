// (2026-12-23) Offline and install for the web app (xiforever.com/app, an installed browser app, the Windows / Linux
// app). The service worker is dist-web/sw.js (scripts/sw.template.js, filled in by scripts/make-offline.js at
// release time). On Android and in development nothing here does anything: the APK carries everything already.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { getJSON, setJSON } from './store';

export type OfflineState = {
  supported: boolean;        // this browser can keep the app (a service worker is allowed here)
  ready: boolean;            // the app opens without internet
  installable: boolean;      // the browser offered "Install" (Chrome, Edge)
  installed: boolean;        // running as an installed app or inside the Windows / Linux app
  desktopApp: boolean;       // the Windows / Linux app (desktop/main.js)
  how: string;               // how to install by hand where the browser offers no button
  media: number; mediaAll: number; bytesHave: number; bytesAll: number;
  images: number; imagesAll: number;
  saving: boolean; progress: string;
};

const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof navigator !== 'undefined';
const g: any = web ? window : {};

let state: OfflineState = {
  supported: web && 'serviceWorker' in navigator && !!g.isSecureContext,
  ready: false, installable: false, installed: false, desktopApp: web && !!g.xifoDesktop, how: '',
  media: 0, mediaAll: 0, bytesHave: 0, bytesAll: 0, images: 0, imagesAll: 0, saving: false, progress: '',
};
const listeners = new Set<(s: OfflineState) => void>();
function set(part: Partial<OfflineState>) {
  state = { ...state, ...part };
  listeners.forEach((f) => f(state));
}

let prompt: any = null;     // the browser's install offer, kept until the player presses Install

function standalone(): boolean {
  try {
    return !!g.matchMedia?.('(display-mode: standalone)').matches || !!g.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
      g.navigator?.standalone === true;
  } catch { return false; }
}

function howToInstall(): string {
  const ua = String(g.navigator?.userAgent || '');
  if (/iPhone|iPad|iPod/.test(ua)) return 'In Safari, tap Share, then Add to Home Screen.';
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua)) return 'In Safari, choose File, then Add to Dock.';
  if (/Firefox/.test(ua)) return 'Firefox can\'t install apps. The app still works offline here after this visit; bookmark xiforever.com/app, or open it in Chrome or Edge to install it.';
  if (/Edg\//.test(ua)) return 'In Edge, open the ⋯ menu, then Apps, then Install this site as an app.';
  if (/Chrome|Chromium/.test(ua)) return 'In Chrome, click the install icon at the right end of the address bar, or open the ⋮ menu, then Cast, save and share, then Install page as app.';
  return 'Use your browser\'s menu to install this page as an app, or bookmark it: it works offline after this visit.';
}

function ask(type: string) {
  const sw = navigator.serviceWorker?.controller;
  if (sw) sw.postMessage({ type });
}

let started = false;
/** Called once at start (App.tsx). Registers the service worker when the build has one. */
export function startOffline() {
  if (!web || started) return;
  started = true;
  set({ installed: standalone() || state.desktopApp, how: howToInstall() });
  g.addEventListener?.('beforeinstallprompt', (e: any) => { e.preventDefault(); prompt = e; set({ installable: true }); });
  g.addEventListener?.('appinstalled', () => { prompt = null; set({ installable: false, installed: true }); });
  if (!state.supported) return;
  const sw = navigator.serviceWorker;
  sw.addEventListener('message', (e: MessageEvent) => {
    const d: any = e.data || {};
    if (d.type === 'xifo-status') {
      set({ ready: !!d.ready, media: d.media | 0, mediaAll: d.mediaAll | 0, bytesHave: d.bytesHave || 0, bytesAll: d.bytesAll || 0,
        images: d.images | 0, imagesAll: d.imagesAll | 0, saving: !!d.saving, progress: d.saving ? state.progress : '' });
    } else if (d.type === 'xifo-progress') {
      set({ saving: d.done < d.of, progress: `${d.done} of ${d.of}` + (d.failed ? `, ${d.failed} could not be saved` : '') });
    }
  });
  sw.addEventListener('controllerchange', () => ask('xifo-status'));
  // sw.js sits next to index.html; a development server has none and answers with the page, which the browser refuses
  const base = String(g.location.pathname || '/').startsWith('/app') ? '/app/' : '/';
  const where = new URL(base + 'sw.js', g.location.origin).href;
  fetch(where, { method: 'HEAD', cache: 'no-store' }).then((r) => {
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !/javascript/.test(type)) { set({ supported: false }); return; }
    return sw.register(where, { updateViaCache: 'none' }).then(() => sw.ready).then(() => ask('xifo-status'));
  }).catch(() => {
    // offline and already registered: the worker still answers
    sw.ready.then(() => ask('xifo-status')).catch(() => {});
  });
}

export function useOffline(): OfflineState {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    setS(state);
    if (web && state.supported) ask('xifo-status');
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}

/** Shows the browser's own Install window (Chrome, Edge). False when the browser offered none. */
export async function installApp(): Promise<boolean> {
  if (!prompt) return false;
  const p = prompt;
  prompt = null;
  set({ installable: false });
  try {
    await p.prompt();
    const choice = await p.userChoice;
    if (choice?.outcome === 'accepted') set({ installed: true });
    return true;
  } catch { return false; }
}

/** Saves all the music and pictures on this device (Settings > Use offline). */
export async function saveAllMedia() {
  if (!web || !state.supported) return;
  try { await navigator.storage?.persist?.(); } catch { /* the browser decides */ }
  set({ saving: true, progress: 'Starting...' });
  ask('xifo-save-media');
}

export function forgetMedia() { if (web) ask('xifo-forget-media'); }

/** The install banner on the home page: shown in a browser that can install, until the player answers. */
export async function bannerWanted(): Promise<boolean> {
  if (!web || state.installed) return false;
  return !(await getJSON<boolean>('offline.bannerDone', false));
}
export function bannerDone() { setJSON('offline.bannerDone', true); }

export const mb = (n: number) => (n / 1048576 >= 100 ? Math.round(n / 1048576) : (n / 1048576).toFixed(1)) + ' MB';
