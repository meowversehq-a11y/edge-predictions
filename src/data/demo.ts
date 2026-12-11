import { Fixture, LiveMatch, Match } from '../engine/types';

// Simulated league so the app works before you add an API token. Names are fictional; results are random.
const NAMES = ['Northgate', 'Redfield', 'Harbor Town', 'Stonebridge', 'Eastvale', 'Lakeside', 'Ironworks', 'Westmoor', 'Crown City', 'Valley Rovers',
  'Highcliff', 'Marlow', 'Oakham', 'Dunmere', 'Kingsford', 'Ashby', 'Pinehurst', 'Silverton', 'Brookvale', 'Fairhaven'];

export function demoData(now = new Date()): { matches: Match[]; fixtures: Fixture[]; live: LiveMatch[] } {
  let seed = 424242;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const pois = (l: number) => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; };
  const att: Record<string, number> = {}, def: Record<string, number> = {};
  NAMES.forEach((t) => { att[t] = Math.exp(0.28 * gauss()); def[t] = Math.exp(0.28 * gauss()); });
  const matches: Match[] = [];
  const fixtures: Fixture[] = [];
  const pairs: [string, string][] = [];
  NAMES.forEach((h) => NAMES.forEach((a) => h !== a && pairs.push([h, a])));
  for (let i = pairs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pairs[i], pairs[j]] = [pairs[j], pairs[i]]; }
  const DAY = 86400000;
  pairs.slice(0, 220).forEach(([h, a], i) => {
    const date = new Date(now.getTime() - (220 - i) * 0.45 * DAY).toISOString();
    matches.push({ id: `d${i}`, date, home: h, away: a, hg: pois(1.45 * att[h] * def[a]), ag: pois(1.15 * att[a] * def[h]) });
  });
  pairs.slice(220, 232).forEach(([h, a], i) => {
    fixtures.push({ id: `f${i}`, date: new Date(now.getTime() + (0.4 + i * 0.5) * DAY).toISOString(), home: h, away: a, leagueKey: 'DEMO', league: 'Demo League', country: 'Simulated' });
  });
  const live: LiveMatch[] = [
    { id: 'L1', date: new Date(now.getTime() - 63 * 60000).toISOString(), home: pairs[232][0], away: pairs[232][1], hg: 1, ag: 0, minute: 63, status: 'IN_PLAY', leagueKey: 'DEMO', league: 'Demo League' },
    { id: 'L2', date: new Date(now.getTime() - 24 * 60000).toISOString(), home: pairs[233][0], away: pairs[233][1], hg: 0, ag: 0, minute: 24, status: 'IN_PLAY', leagueKey: 'DEMO', league: 'Demo League' },
  ];
  return { matches, fixtures, live };
}
