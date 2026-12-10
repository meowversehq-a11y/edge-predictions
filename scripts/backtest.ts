import { fitLeague } from '../src/engine/model';
import { predict } from '../src/engine/predict';
import { Match } from '../src/engine/types';

// Simulated league with KNOWN true strengths, so we can check the engine recovers them and is calibrated.
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pois = (l: number) => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());

const N = 20, HOME = 1.45, AWAY = 1.15;
const teams = Array.from({ length: N }, (_, i) => `T${i}`);
const att: Record<string, number> = {}, def: Record<string, number> = {};
teams.forEach((t) => { att[t] = Math.exp(0.25 * gauss()); def[t] = Math.exp(0.25 * gauss()); });

const all: Match[] = [];
const start = new Date('2026-08-15').getTime();
let id = 0;
for (let round = 0; round < 2; round++)
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      const h = teams[i], a = teams[j];
      all.push({ id: String(id++), date: new Date(start + all.length * 0.55 * 86400000).toISOString(), home: h, away: a,
        hg: pois(HOME * att[h] * def[a]), ag: pois(AWAY * att[a] * def[h]) });
    }
all.sort((x, y) => +new Date(x.date) - +new Date(y.date));

const split = Math.floor(all.length * 0.6);
const train = all.slice(0, split), test = all.slice(split);
const league = fitLeague(train, new Date(test[0].date));

// rating recovery
const est = teams.map((t) => league.ratings[t].att), tru = teams.map((t) => att[t]);
const corr = (a: number[], b: number[]) => { const ma = a.reduce((x, y) => x + y) / a.length, mb = b.reduce((x, y) => x + y) / b.length;
  let n = 0, da = 0, db = 0; a.forEach((v, i) => { n += (v - ma) * (b[i] - mb); da += (v - ma) ** 2; db += (b[i] - mb) ** 2; }); return n / Math.sqrt(da * db); };
console.log('train matches', train.length, 'test matches', test.length);
console.log('attack rating correlation with truth:', corr(est, tru).toFixed(3));
console.log('defence rating correlation with truth:', corr(teams.map((t) => league.ratings[t].def), teams.map((t) => def[t])).toFixed(3));

// holdout scoring
let ll = 0, llBase = 0, brierBtts = 0, brierOver = 0, n = 0, brierBase = 0;
const bins: { p: number; hit: number }[][] = Array.from({ length: 5 }, () => []);
const bH = train.reduce((a, m) => a + (m.hg > m.ag ? 1 : 0), 0) / train.length;
const bD = train.reduce((a, m) => a + (m.hg === m.ag ? 1 : 0), 0) / train.length;
const bA = 1 - bH - bD;
const bBtts = train.filter((m) => m.hg > 0 && m.ag > 0).length / train.length;
const bOver = train.filter((m) => m.hg + m.ag > 2.5).length / train.length;
test.forEach((m) => {
  const p = predict(league, m.home, m.away);
  const out = m.hg > m.ag ? 0 : m.hg === m.ag ? 1 : 2;
  ll += -Math.log([p.p1, p.pX, p.p2][out]);
  llBase += -Math.log([bH, bD, bA][out]);
  const b = m.hg > 0 && m.ag > 0 ? 1 : 0, o = m.hg + m.ag > 2.5 ? 1 : 0;
  brierBtts += (p.bttsYes - b) ** 2; brierOver += (p.over['2.5'] - o) ** 2;
  brierBase += (bBtts - b) ** 2 + (bOver - o) ** 2;
  const bi = Math.min(4, Math.floor(p.p1 * 5)); bins[bi].push({ p: p.p1, hit: out === 0 ? 1 : 0 });
  n++;
  const sum = p.p1 + p.pX + p.p2; if (Math.abs(sum - 1) > 1e-9) throw new Error('1X2 does not sum to 1');
  if (p.over['0.5'] < p.over['1.5'] || p.over['1.5'] < p.over['2.5']) throw new Error('over lines not monotone');
});
console.log('1X2 log-loss  model:', (ll / n).toFixed(4), ' naive baseline:', (llBase / n).toFixed(4), '(lower is better)');
console.log('BTTS+Over2.5 Brier  model:', ((brierBtts + brierOver) / n).toFixed(4), ' naive baseline:', (brierBase / n).toFixed(4));
console.log('Home-win calibration (predicted vs actual):');
bins.forEach((b, i) => b.length && console.log(`  ${i * 20}-${i * 20 + 20}%  n=${String(b.length).padStart(3)}  predicted ${(b.reduce((a, x) => a + x.p, 0) / b.length * 100).toFixed(1)}%  actual ${(b.reduce((a, x) => a + x.hit, 0) / b.length * 100).toFixed(1)}%`));
const s = predict(league, 'T0', 'T1');
console.log('sample', s.home, 'v', s.away, 'xG', s.homeXg, s.awayXg, '1X2', [s.p1, s.pX, s.p2].map((x) => x.toFixed(3)).join('/'), 'BTTS', s.bttsYes.toFixed(3), 'picks:', s.safest?.selection, '|', s.balanced?.selection, '|', s.bold?.selection);
