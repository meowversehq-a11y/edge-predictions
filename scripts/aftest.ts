import { apiError, parseFinished, parseFixtures, leagueKey } from '../src/data/afParse';
import { fitLeague } from '../src/engine/model';
import { predict } from '../src/engine/predict';
import { rowsForRisk, topRows, why, wrong } from '../src/engine/picks';
import { classify, RISK_CONFIG } from '../src/engine/risk';
import { demoData } from '../src/data/demo';

let fails = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// 1. Parser against hand-written responses that follow API-Football's documented shape (NOT real API output).
const mk = (id: number, st: string, gh: number | null, ga: number | null, el: number | null = null) => ({
  fixture: { id, date: '2026-12-11T17:00:00+03:00', status: { short: st, elapsed: el } },
  league: { id: 39, name: 'Premier League', country: 'England', logo: 'l.png', season: 2026 },
  teams: { home: { name: 'A', logo: 'a.png' }, away: { name: 'B', logo: 'b.png' } }, goals: { home: gh, away: ga },
});
const r = parseFixtures({ response: [mk(1, 'NS', null, null), mk(2, 'FT', 2, 1), mk(3, '2H', 1, 0, 67), mk(4, 'HT', 0, 0, 45), mk(5, 'PST', null, null), mk(6, 'FT', null, null)] });
ok(r.fixtures.length === 1 && r.fixtures[0].leagueKey === leagueKey(39, 2026) && r.fixtures[0].homeLogo === 'a.png', 'upcoming fixture parsed with league key + logos');
ok(r.matches.length === 1 && r.matches[0].hg === 2, 'finished match parsed; finished-without-score skipped');
ok(r.live.length === 2 && r.live[0].minute === 67 && r.live[1].status === 'PAUSED', 'live + half-time parsed');
ok(apiError({ errors: [] }) === null && apiError({ errors: {} }) === null, 'empty errors ignored');
ok(apiError({ errors: { plan: 'Free plans do not have access to this season' } })?.kind === 'plan', 'plan error recognised');
ok(apiError({ errors: { requests: 'limit reached' } })?.kind === 'daily' && apiError({ errors: { rateLimit: 'x' } })?.kind === 'rate', 'daily / rate errors recognised');

const pr = parseFinished({ response: [mk(2, 'FT', 2, 1), mk(7, 'AET', 1, 1), mk(1, 'NS', null, null), mk(6, 'FT', null, null)] });
ok(pr.length === 2 && pr[0][0] === 39 && pr[0][1] === '2026-12-11' && pr[0][4] === 2, 'past-day rows: finished only, compact tuple');

// 2. Risk rules
ok(classify('Correct score', 0.9, 100) === 'HIGH', 'correct score is always high risk');
ok(classify('Total goals', 0.8, 20) === 'HIGH' && classify('Total goals', 0.8, 40) === 'MEDIUM' && classify('Total goals', 0.8, 90) === 'LOW', 'same probability, risk depends on data confidence');

// 3. Whole pipeline on simulated data
const d = demoData();
const lg = fitLeague(d.matches);
const items = d.fixtures.map((f) => ({ f: { ...f, leagueKey: 'main' }, p: predict(lg, f.home, f.away) }));
ok(items.every(({ p }) => Math.abs(p.p1 + p.pX + p.p2 - 1) < 1e-6), '1X2 sums to 100%');
ok(items.every(({ p }) => p.picks.every((x) => x.risk === classify(x.market, x.prob, p.confidence))), 'every pick risk follows the rules');
ok(items.every(({ p }) => !p.safest || p.safest.risk === 'LOW') && items.every(({ p }) => !p.bold || p.bold.risk === 'HIGH'), 'safest is low risk, bold is high risk');
ok(items.every(({ p }) => p.over['1.5'] <= p.over['0.5'] && p.over['2.5'] <= p.over['1.5'] && p.over['4.5'] <= p.over['3.5']), 'over lines are consistent');
for (const risk of ['LOW', 'MEDIUM', 'HIGH'] as const) {
  const rows = rowsForRisk(items, risk);
  ok(rows.every((x) => x.pick.risk === risk) && new Set(rows.map((x) => x.f.id)).size === rows.length, `${risk}: right risk, one per match (${rows.length} rows)`);
}
const top = topRows(items, 'all');
ok(top.every((x) => x.pick.prob >= RISK_CONFIG.topMinProb && x.pick.risk !== 'HIGH' && x.pick.market !== 'Correct score') && new Set(top.map((x) => x.f.id)).size === top.length, `top picks meet floors, no duplicates (${top.length})`);
ok(topRows(items, 'goals').every((x) => /goals|score/i.test(x.pick.market)) && topRows(items, 'result').every((x) => /result|chance|no bet/i.test(x.pick.market)), 'goal/result filters respected');
ok(top.slice(1).every((x, i) => top[i].score >= x.score), 'top picks sorted by score');
if (top[0]) { console.log('\nSAMPLE (simulated league):', top[0].f.home, 'v', top[0].f.away, '|', top[0].pick.market, top[0].pick.selection, Math.round(top[0].pick.prob * 100) + '%'); console.log(why(top[0].pick, top[0].p).join('\n')); console.log(wrong(top[0].pick, top[0].p).join('\n')); }
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
