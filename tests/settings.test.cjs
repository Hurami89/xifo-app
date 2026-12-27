// Render Settings with inert native controls. No device, network or installer.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), { renderToStaticMarkup } = require('react-dom/server');
const { StyleSheet } = require('react-native-web');
const fileName = path.resolve(__dirname, '../src/Desktop.tsx');
const js = ts.transpileModule(fs.readFileSync(fileName, 'utf8') + '\nexport {Settings};', {
  fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;

const release = { tag: 'v3.0.0', url: 'https://example.invalid/app.apk' };
function draw(OS, update = null) {
  const result = { actions: {}, closed: 0, installed: [], updates: [] };
  const parent = React.createContext({ pressed: false });
  function container(props) {
    const inherited = React.useContext(parent);
    if (props.accessibilityLabel) result.actions[props.accessibilityLabel] = props.onPress;
    return React.createElement(parent.Provider, { value: {
      pressed: inherited.pressed || !!props.onPress, style: StyleSheet.flatten(props.style),
    } }, props.children);
  }
  function scroll(props) {
    result.parent = React.useContext(parent);
    result.scroll = StyleSheet.flatten(props.style);
    return props.children;
  }
  function button({ label, onPress }) {
    result.actions[label] = onPress;
    return React.createElement('button', null, label);
  }
  const mocks = {
    'react-native': { StyleSheet, Platform: { OS }, View: container, Pressable: container,
      Switch: () => null, ScrollView: scroll },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 24, bottom: 32, left: 0, right: 0 }) },
    './theme': { TH: {}, THEMES: {} },
    './ui': { T: ({ children }) => React.createElement('p', null, children), Btn: button, IconBtn: button, F: {} },
    './sfx': { useSound: () => ({}) },
    './OfflinePanel': { OfflineSettings: () => 'Offline section' },
    './update': { APP_VERSION: '2.2.12', checkUpdate: async () => release, installUpdate: u => result.installed.push(u) },
  };
  const mod = {};
  new Function('require', 'exports', js)(id => id === 'react' || id === 'react/jsx-runtime' ? require(id) : mocks[id] || {}, mod);
  result.html = renderToStaticMarkup(React.createElement(mod.Settings, {
    close: () => result.closed++, update, setUpdate: u => result.updates.push(u),
  }));
  return result;
}

test('Android gives scrolling its own bounded area and keeps outside taps separate', () => {
  const view = draw('android');
  assert.equal(view.parent.pressed, false);
  assert.equal(view.parent.style.height, '86%');
  assert.ok(view.parent.style.paddingBottom >= 32);
  assert.equal(view.scroll.flex, 1);
  view.actions['Close settings']();
  view.actions.Close();
  assert.equal(view.closed, 2);
});

test('Android check and install are ahead of sound controls and keep their callbacks', async () => {
  const check = draw('android'), install = draw('android', release);
  assert.match(check.html, /Check for updates.*Sound/s);
  assert.match(install.html, /Update to v3\.0\.0.*Sound/s);
  await check.actions['Check for updates']();
  assert.deepEqual(check.updates, [release]);
  install.actions['Update to v3.0.0']();
  assert.deepEqual(install.installed, [release]);
  assert.equal(install.closed + check.closed, 0);
});

test('iOS and web keep their content-sized sheet and only web shows offline options', () => {
  for (const os of ['web', 'ios']) {
    const view = draw(os, release);
    assert.doesNotMatch(view.html, /Check for updates|Update to/);
    assert.equal(view.html.includes('Offline section'), os === 'web');
    assert.equal(view.parent.style.height, undefined);
    assert.equal(view.parent.style.maxHeight, '86%');
  }
});
