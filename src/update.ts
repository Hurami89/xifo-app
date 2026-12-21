// Is a newer version of this app out? (2026-11-25) Asked of GitHub's newest release of Hurami89/xifo-app. Only the
// phone app needs it: the PC / Linux app and xiforever.com/app always show the newest version by themselves.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { appReleasesApi } from './store';

export const APP_VERSION = Constants.expoConfig?.version || '1.0.0';
export type Update = { tag: string; url: string };

export const newer = (a: string, b: string) => {
  const pa = a.replace(/^v/, '').split('.').map(Number);
  const pb = b.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};

/** The newer release (with its APK link), null when this is the newest, 'error' when GitHub can't be reached. */
export async function checkUpdate(): Promise<Update | null | 'error'> {
  if (Platform.OS !== 'android') return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10000);
    const r = await fetch(appReleasesApi(), { signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' } });
    clearTimeout(t);
    if (!r.ok) return 'error';
    const a = await r.json();
    const apk = a?.assets?.find((x: any) => String(x.name).endsWith('.apk'));
    return a?.tag_name && newer(a.tag_name, APP_VERSION) ? { tag: a.tag_name, url: apk?.browser_download_url || a.html_url } : null;
  } catch {
    return 'error';
  }
}

// (2026-11-29, Altair: "I have to get android to let me download and run a file before it'll let me update ... they
// reset after like 15m") On Android the app now downloads the new APK itself and opens the system installer with it,
// so Android asks once to let *this app* install updates (Settings > Apps > XI Forever > Install unknown apps) instead
// of asking for the browser every time. Anything that goes wrong falls back to opening the link as before.
export async function installUpdate(u: Update, say: (text: string) => void = () => {}): Promise<void> {
  if (Platform.OS !== 'android') return;
  const { Linking } = require('react-native');
  const viaBrowser = () => Linking.openURL(u.url).catch(() => {});
  if (!/\.apk(\?|$)/i.test(u.url)) return viaBrowser();
  try {
    const FS = require('expo-file-system');
    const IL = require('expo-intent-launcher');
    say(`Downloading ${u.tag}...`);
    const dest = new FS.File(FS.Paths.cache, 'xifo-update.apk');
    try { if (dest.exists) dest.delete(); } catch { /* an old download that can't be removed is overwritten below */ }
    const file = await FS.File.downloadFileAsync(u.url, dest, { idempotent: true });
    const contentUri = file.info?.().contentUri || file.contentUri;
    if (!contentUri) throw new Error('no content uri');
    say('Opening the installer...');
    await IL.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      type: 'application/vnd.android.package-archive',
      flags: 1,                                    // FLAG_GRANT_READ_URI_PERMISSION: the installer may read the file
    });
    say('');
  } catch {
    say('');
    viaBrowser();
  }
}
