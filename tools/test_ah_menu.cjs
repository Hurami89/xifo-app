// Run the existing auction-house menu tests in Node without launching the Expo app.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function run(name, modules, check = false) {
  const source = fs.readFileSync(path.resolve(__dirname, name), 'utf8');
  const js = ts.transpileModule(source, { fileName: name, compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  }}).outputText;
  const output = {};
  const resolve = id => {
    if (!Object.hasOwn(modules, id)) throw new Error('Missing test module ' + id);
    return modules[id];
  };
  new Function('require', 'exports', js + (check ? '\nif (bad) process.exitCode=1;' : ''))(resolve, output);
  return output;
}
const store = {LINKS:{}};
const armory = run('../src/armory.ts', { './store': store, 'expo-crypto': {} });
const market = run('../src/MarketScreen.tsx', {
  react: require('react'), 'react-native': { Platform: { OS: 'web' }, StyleSheet: { create: x => x } },
  './ui': { C: {}, F: {} }, './armory': armory, './MeScreen': {}, './store': store,
  './crafting/engine': { itemName: String },
});
run('test_ah_menu.ts', { '../src/MarketScreen': market }, true);
