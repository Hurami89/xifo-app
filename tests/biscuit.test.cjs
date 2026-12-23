// Exercise the shipped animation data, WeatherScreen's clock and the RN Web frame crop.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const React = require('react'), RN = require('react-native-web');
const {renderToStaticMarkup} = require('react-dom/server');
const root = path.join(__dirname, '..');
const cues = require('../src/weather/motion.json');

function load(fileName, resolve, extra = '') {
  const source = fs.readFileSync(path.join(root, 'src', fileName), 'utf8') + extra;
  const js = ts.transpileModule(source, {
    fileName, compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022,
      jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true},
  }).outputText;
  const out = {};
  new Function('require', 'exports', js)(resolve, out);
  return out;
}
const art = load('weather/art.ts', id => ({uri:id}));
const {DOG_W, DOG_H, DOG_COLS, DOG_ROWS, MAP_W, MAP_H, STATIONS} = art;
const images = [];
const modules = {
  'react-native':{...RN, Image:props => {images.push(props); return null;}},
  './weather/art':art, './weather/motion.json':cues, './weather/engine':{ZONES:[]},
  './ui':{F:{}}, './theme':{TH:{}}, './store':{}, './scenery':{},
};
const {reportPose, duration, starPosition, LiveShot, Wand} = load(
  'WeatherScreen.tsx', id => modules[id] ?? require(id), '\nexport {LiveShot, Wand};\n');
const intro = {kind:'intro', text:'Sunny skies. '.repeat(20)};
const station = {...intro, kind:'station', station:0};
const outro = {...intro, kind:'outro'};
const step = 1000 / cues.fps;
const speech = intro.text.length * cues.typeMs;
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-6, a+' should equal '+b);

test('shared Biscuit compiler verifies the shipped sheets and cues without writing', () => {
  const args = ['art/make_biscuit.cjs', '--check'];
  if (process.env.XIFO_KIT) args.push('--kit', path.resolve(process.env.XIFO_KIT));
  execFileSync(process.execPath, args, {cwd:root, encoding:'utf8'});
});

test('speech, rest and celebration use all 24 presenter frames within the atlas', () => {
  assert.equal(cues.fps, 20);
  assert.equal(DOG_COLS * DOG_ROWS, 24);
  const seen = new Set();
  for (const clip of [cues.idle, cues.talk, cues.point, cues.hold, cues.cheer]) {
    assert.equal(clip.length * step, 4800);
    for (const [frame, lift, x, y] of clip) {
      assert.ok(Number.isInteger(frame) && frame >= 0 && frame < DOG_COLS * DOG_ROWS);
      assert.ok(lift >= 0 && lift < DOG_H && x >= 0 && x < DOG_W && y >= 0 && y < DOG_H);
      seen.add(frame);
    }
  }
  assert.equal(seen.size, DOG_COLS * DOG_ROWS);
});

test('long lines play the windup once, then loop speech before settling at the last letter', () => {
  for (const [line, talking, rest] of [[intro, cues.talk, cues.idle], [station, cues.point, cues.hold]]) {
    assert.deepEqual(reportPose(line, -100), talking[0]);
    const tail = talking.slice(talking.length / 2);
    const sequence = [...talking, ...tail, ...tail];
    sequence.forEach((pose,i) => assert.deepEqual(reportPose(line, i*step), pose));
    assert.deepEqual(reportPose(line, step-1), talking[0]);
    assert.deepEqual(reportPose(line, speech-1), tail[Math.floor((speech-1)/step) % tail.length]);
    [...rest, ...rest].forEach((pose,i) => assert.deepEqual(reportPose(line, speech+i*step), pose));
  }
});

test('outro cheers once after speaking, with enough time to read each line', () => {
  assert.equal(duration(''), 6000);
  assert.equal(duration('x'.repeat(35)), 6000);
  assert.equal(duration('x'.repeat(36)), 6100);
  assert.equal(duration(outro.text), speech + 45*outro.text.length + 2500);
  assert.deepEqual(reportPose(outro, 0), cues.talk[0]);
  [...cues.cheer, ...cues.idle].forEach((pose,i) => assert.deepEqual(reportPose(outro, speech+i*step), pose));
});

test('the star follows the moving wand tip, arcs inside the map and hits every station', () => {
  assert.equal(STATIONS.length, 22);
  assert.equal(cues.flightMs, 800);
  assert.equal(cues.impactMs, 600);
  for (const to of STATIONS) {
    for (let t=0; t<=cues.flightMs; t+=step) {
      const pose = reportPose(station, t);
      const [x0,y0] = starPosition(to, pose, 0);
      near(x0, 261 + (pose[2] - DOG_W/2)*.78);
      near(y0, 162 - pose[1] + (pose[3] - DOG_H)*.78);
      const u = t / cues.flightMs;
      const [x,y] = starPosition(to, pose, u);
      near(x, x0*(1-u) + to.x*u);
      assert.ok(x >= 3 && x <= MAP_W-3 && y >= 3 && y <= MAP_H-3, to.key);
      if (u === .5) assert.ok(y < (y0+to.y)/2, to.key);
      if (u === 1) near(y, to.y);
    }
  }
  const render = age => renderToStaticMarkup(React.createElement(Wand, {
    age, to:STATIONS[0], P:1, pose:reportPose(station, age),
  }));
  assert.ok(render(0) && render(cues.flightMs) && render(cues.flightMs+cues.impactMs-1));
  assert.equal(render(cues.flightMs+cues.impactMs), '');
});

test('reduced motion holds one pose and renders the full caption and correct crop immediately', () => {
  for (const [line, pose] of [[intro,cues.idle[0]], [station,cues.hold[0]], [outro,cues.idle[0]]]) {
    for (const age of [0, 500, speech, speech+900, duration(line.text)]) {
      assert.deepEqual(reportPose(line, age, true), pose);
    }
    images.length = 0;
    const cur = {...line, text:'Sunny skies today.'};
    const html = renderToStaticMarkup(React.createElement(LiveShot, {cur, motion:false, P:1.25}));
    assert.ok(html.includes('aria-label="Biscuit. '+cur.text+'"'));
    assert.ok(html.includes('>'+cur.text+'<'));
    assert.equal(images.length, 1);
    assert.equal(images[0].source, art.PICS.presenter);
    const {left, top, width, height} = RN.StyleSheet.flatten(images[0].style);
    near(-left * DOG_COLS / width, pose[0] % DOG_COLS);
    near(-top * DOG_ROWS / height, Math.floor(pose[0] / DOG_COLS));
  }
});
