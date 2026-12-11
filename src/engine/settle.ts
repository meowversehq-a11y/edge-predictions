export type Outcome = 'W' | 'L' | 'P'; // win, loss, push (draw no bet on a draw)

/** Decide whether a pick won, from the final score. Market and selection strings are exactly the ones predict() creates. */
export function settlePick(market: string, selection: string, home: string, away: string, hg: number, ag: number): Outcome | null {
  const w = (b: boolean): Outcome => (b ? 'W' : 'L');
  if (market === 'Match result') {
    if (selection === 'Draw') return w(hg === ag);
    if (selection === `${home} win`) return w(hg > ag);
    if (selection === `${away} win`) return w(ag > hg);
  } else if (market === 'Double chance') {
    if (selection === `${home} or draw`) return w(hg >= ag);
    if (selection === `${away} or draw`) return w(ag >= hg);
    if (selection === `${home} or ${away}`) return w(hg !== ag);
  } else if (market === 'Draw no bet') {
    if (hg === ag) return 'P';
    if (selection === home) return w(hg > ag);
    if (selection === away) return w(ag > hg);
  } else if (market === 'Both teams to score') {
    const both = hg > 0 && ag > 0;
    return selection === 'Yes' ? w(both) : selection === 'No' ? w(!both) : null;
  } else if (market === 'Total goals') {
    const m = /^(Over|Under) ([0-9.]+)$/.exec(selection);
    if (m) return w(m[1] === 'Over' ? hg + ag > Number(m[2]) : hg + ag < Number(m[2]));
  } else if (market === `${home} goals`) {
    return selection === 'Over 0.5' ? w(hg > 0) : null;
  } else if (market === `${away} goals`) {
    return selection === 'Over 0.5' ? w(ag > 0) : null;
  } else if (market === 'Correct score') {
    return w(selection === `${hg}-${ag}`);
  }
  return null;
}
