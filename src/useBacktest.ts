import { useEffect, useState } from 'react';
import { backtest, Rec } from './engine/history';
import { CompetitionData } from './data/api';

const cache: { key: string; recs: Rec[] } = { key: '', recs: [] };

/** Replays the last 30 days for every loaded league (walk-forward, no look-ahead). Cached until data changes. */
export function useBacktest(comps: Record<string, CompetitionData>, enabled: boolean) {
  const key = Object.entries(comps).map(([k, c]) => `${k}:${c.fetchedAt}`).join('|');
  const [recs, setRecs] = useState<Rec[]>(cache.key === key ? cache.recs : []);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!enabled || !key) return;
    if (cache.key === key) { setRecs(cache.recs); return; }
    let off = false;
    setBusy(true);
    (async () => {
      const all: Rec[] = [];
      for (const [code, c] of Object.entries(comps)) { all.push(...(await backtest(code, c.matches, 30))); if (off) return; }
      cache.key = key; cache.recs = all;
      if (!off) { setRecs(all); setBusy(false); }
    })();
    return () => { off = true; setBusy(false); };
  }, [enabled, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { recs, busy };
}
