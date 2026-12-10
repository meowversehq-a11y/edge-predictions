import { fitLeague } from '../src/engine/model';
import { predictLive, estimateMinute } from '../src/engine/live';
import { predict } from '../src/engine/predict';
import { demoData } from '../src/data/demo';

const { matches } = demoData();
const L = fitLeague(matches);
const [h, a] = ['Northgate', 'Redfield'];
const pre = predict(L, h, a);
const at0 = predictLive(L, h, a, 0, 0, 0);
console.log('pre-match 1X2', [pre.p1, pre.pX, pre.p2].map((x) => x.toFixed(3)).join('/'), '| live at 0-0, 0\'', [at0.p1, at0.pX, at0.p2].map((x) => x.toFixed(3)).join('/'));
const checks: [string, number, number, number][] = [['0-0 min 80', 0, 0, 80], ['1-0 min 60', 1, 0, 60], ['2-0 min 85', 2, 0, 85], ['0-1 min 70', 0, 1, 70], ['1-1 min 89', 1, 1, 89]];
for (const [n, hg, ag, m] of checks) {
  const r = predictLive(L, h, a, hg, ag, m);
  const sum = r.p1 + r.pX + r.p2;
  if (Math.abs(sum - 1) > 1e-9) throw new Error('sum != 1 for ' + n);
  console.log(n.padEnd(11), '1X2', [r.p1, r.pX, r.p2].map((x) => x.toFixed(3)).join('/'), 'BTTS', r.bttsYes.toFixed(3), 'O2.5', r.over['2.5'].toFixed(3), 'final', r.mostLikelyFinal);
}
const k = new Date('2026-12-10T15:00:00Z').getTime();
console.log('minute est:', estimateMinute('2026-12-10T15:00:00Z', 'IN_PLAY', k + 30 * 60000), estimateMinute('2026-12-10T15:00:00Z', 'PAUSED', k + 50 * 60000), estimateMinute('2026-12-10T15:00:00Z', 'IN_PLAY', k + 75 * 60000), estimateMinute('2026-12-10T15:00:00Z', 'IN_PLAY', k + 130 * 60000));
