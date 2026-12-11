import { demoData } from '../src/data/demo';
import { fitLeague } from '../src/engine/model';
import { predict } from '../src/engine/predict';
import { rowsForRisk, topRows, why, wrong } from '../src/engine/picks';
import { classify, RISK_CONFIG } from '../src/engine/risk';
import { settlePick } from '../src/engine/settle';
import { backtest, record, settleAll, summarize } from '../src/engine/history';
import { manualPredict } from '../src/engine/manual';

let fails = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  ok(classify('Correct score', 0.9, 100) === 'HIGH', 'correct score is always high risk');
  ok(classify('Total goals', 0.8, 20) === 'HIGH' && classify('Total goals', 0.8, 40) === 'MEDIUM' && classify('Total goals', 0.8, 90) === 'LOW', 'risk depends on data confidence, not probability alone');

  // settle: every market against a known score (Arsenal 2-1 Everton)
  const S = (m: string, s: string, h = 2, a = 1) => settlePick(m, s, 'Arsenal', 'Everton', h, a);
  ok(S('Match result', 'Arsenal win') === 'W' && S('Match result', 'Draw') === 'L' && S('Match result', 'Everton win') === 'L', 'settle: match result');
  ok(S('Double chance', 'Everton or draw') === 'L' && S('Double chance', 'Arsenal or draw') === 'W' && S('Double chance', 'Arsenal or Everton', 1, 1) === 'L', 'settle: double chance');
  ok(S('Draw no bet', 'Arsenal', 1, 1) === 'P' && S('Draw no bet', 'Everton') === 'L', 'settle: draw no bet (push on draw)');
  ok(S('Both teams to score', 'Yes') === 'W' && S('Both teams to score', 'No') === 'L' && S('Both teams to score', 'Yes', 2, 0) === 'L', 'settle: BTTS');
  ok(S('Total goals', 'Over 2.5') === 'Over' as any || S('Total goals', 'Over 2.5') === 'W', 'settle: over 2.5 on 3 goals');
  ok(S('Total goals', 'Under 3.5') === 'W' && S('Total goals', 'Over 3.5') === 'L' && S('Total goals', 'Under 2.5') === 'L', 'settle: over/under');
  ok(S('Arsenal goals', 'Over 0.5') === 'W' && S('Everton goals', 'Over 0.5', 2, 0) === 'L', 'settle: team goals');
  ok(S('Correct score', '2-1') === 'W' && S('Correct score', '1-1') === 'L', 'settle: correct score');

  // pipeline on simulated league
  const d = demoData();
  const lg = fitLeague(d.matches);
  const items = d.fixtures.map((f) => ({ f, p: predict(lg, f.home, f.away) }));
  ok(items.every(({ p }) => Math.abs(p.p1 + p.pX + p.p2 - 1) < 1e-6), '1X2 sums to 100%');
  ok(items.every(({ p }) => p.picks.every((x) => x.risk === classify(x.market, x.prob, p.confidence))), 'pick risk follows the rules');
  for (const r of ['LOW', 'MEDIUM', 'HIGH'] as const) { const rows = rowsForRisk(items, r); ok(rows.every((x) => x.pick.risk === r) && new Set(rows.map((x) => x.f.id)).size === rows.length, `${r}: one per match (${rows.length})`); }
  const top = topRows(items, 'all');
  ok(top.every((x) => x.pick.prob >= RISK_CONFIG.topMinProb && x.pick.risk !== 'HIGH') && new Set(top.map((x) => x.f.id)).size === top.length, `top picks floors + no duplicates (${top.length})`);

  // history: record before kickoff, never change, settle later
  const now = new Date();
  const r1 = record([], items, now);
  ok(r1.length > 0 && record(r1, items, now).length === r1.length, `record saves once (${r1.length}), second call adds nothing`);
  ok(record([], items, new Date(now.getTime() + 30 * 86400000)).length === 0, 'nothing is saved after kickoff');
  const fake = r1.slice(0, 3).map((r) => ({ id: r.id, date: r.date, home: r.home, away: r.away, hg: 2, ag: 1 }));
  const settled = settleAll(r1, fake);
  ok(settled.filter((r) => r.result).length >= 1 && r1.every((r) => !r.result), 'settle fills results without mutating the originals');

  // backtest has no look-ahead
  const bt = await backtest('DEMO', d.matches, 30, now);
  const st = summarize(bt);
  ok(bt.length > 20 && bt.every((r) => +new Date(r.madeAt) <= +new Date(r.date)), `backtest made ${bt.length} predictions, all dated before their match`);
  ok(st.total > 0 && st.accuracy! >= 0 && st.accuracy! <= 1 && st.brier! >= 0 && st.brier! <= 1, `stats ok: ${st.total} settled, accuracy ${Math.round(st.accuracy! * 100)}%, Brier ${st.brier!.toFixed(3)}, log loss ${st.logLoss!.toFixed(3)}`);
  console.log('  by risk:', JSON.stringify(Object.fromEntries(Object.entries(st.byRisk).map(([k, v]) => [k, `${v.n} @ ${v.acc == null ? '-' : Math.round(v.acc * 100) + '%'}`]))));

  // manual entry
  const { p } = manualPredict({ home: 'Alpha', away: 'Beta', hGF: 2.2, hGA: 0.8, aGF: 1.0, aGA: 1.9, hForm: 'WWWDW', aForm: 'LLDLL', sample: 10, leagueAvg: 1.3 });
  ok(p.p1 > p.p2 && p.p1 + p.pX + p.p2 > 0.999 && p.homeXg > p.awayXg, `manual: strong home side favoured (xG ${p.homeXg}-${p.awayXg}, win ${Math.round(p.p1 * 100)}%)`);
  ok(p.homeProfile.strengths.some((s) => /Hot form/.test(s)) && p.awayProfile.weaknesses.some((s) => /Poor form/.test(s)), 'manual: form text derived from input');
  const thin = manualPredict({ home: 'A', away: 'B', hGF: 3, hGA: 0.5, aGF: 0.5, aGA: 3, hForm: '', aForm: '', sample: 3, leagueAvg: 1.3 });
  ok(!thin.p.enoughData && thin.p.confidenceLabel === 'Low', 'manual: tiny sample is flagged low data');
  ok(why(p.picks[0], p).length === 3 && wrong(p.picks[0], p).length >= 3, 'manual: explanations render');
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
