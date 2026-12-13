// node helpers_test.js : the pure helpers of src/RecruitMerits.tsx
const ts = require('typescript'), fs = require('fs'), Module = require('module');
const out = ts.transpileModule(fs.readFileSync('src/RecruitMerits.tsx', 'utf8'), { compilerOptions: { module: 'commonjs', jsx: 'react', target: 'es2020', esModuleInterop: true } }).outputText;
const stubs = { 'react': { useCallback: (f) => f, useEffect() {}, useRef: (v) => ({ current: v }), useState: (v) => [v, () => {}], createElement() {} },
  'react-native': { Alert: {}, Platform: { OS: 'web' }, StyleSheet: { create: (x) => x }, View: 'View' },
  './ui': { Btn: 'Btn', C: {}, F: {}, T: 'T', Win: 'Win' }, './armory': {} };
const m = { exports: {} };
new Function('require', 'module', 'exports', out)((n) => stubs[n] || require(n), m, m.exports);
const { meritNote, canRaise, canLower, recruitsOf } = m.exports;
let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
const M = (count, max, next, queued = 0) => ({ id: 64, label: 'Max hp', count, max, next, queued });
const R = (points, name = 'Humef', char = 'Hurami') => ({ id: 1, owner: 5, char, name, job: 'WAR', level: 75, points, most: 30, limit: 0, mode: 1, at: 0, status: '', results: [], waiting: 0, groups: [] });
check('note: next cost', meritNote(M(2, 8, 3)) === 'next: 3 points' && meritNote(M(0, 8, 1)) === 'next: 1 point');
check('note: waiting', meritNote(M(2, 8, 3, 2)) === '+2 waiting' && meritNote(M(2, 8, 3, -1)) === '-1 waiting');
check('note: maximum', meritNote(M(8, 8, 9)) === 'at its maximum');
check('raise: needs room and points', canRaise(R(3), M(2, 8, 3)) && !canRaise(R(0), M(2, 8, 3)) && !canRaise(R(9), M(8, 8, 9)));
check('raise: what waits counts', !canRaise(R(9), M(6, 8, 7, 2)) && canRaise(R(9), M(6, 8, 7, 1)));
check('lower: needs something to lower', canLower(M(1, 8, 2)) && !canLower(M(0, 8, 1)) && !canLower(M(2, 8, 3, -2)) && canLower(M(0, 8, 1, 1)));
const all = [R(1, 'Zed'), R(1, 'Abe'), R(1, 'Other', 'Dan'), R(1, 'NoChar', '')];
check('recruitsOf: this character\'s, by name, whatever the case', recruitsOf(all, 'hurami').map((r) => r.name).join() === 'Abe,Zed' && recruitsOf(all, 'Dan').length === 1);
check('recruitsOf: nothing yet', recruitsOf(undefined, 'Hurami').length === 0 && recruitsOf(all, 'Nobody').length === 0);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
