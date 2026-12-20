import type { EndRecord, SessionRecord } from './types';

export type PrintableScorecardRound = {
  roundNumber: number;
  ends: Array<EndRecord | null>;
  totalScore: number;
  tens: number;
  xs: number;
  nines: number;
};

export function summarizePrintableScorecardRounds(rounds: PrintableScorecardRound[]) {
  return rounds.reduce(
    (summary, round) => ({
      totalScore: summary.totalScore + round.totalScore,
      tens: summary.tens + round.tens,
      xs: summary.xs + round.xs,
      nines: summary.nines + round.nines,
    }),
    { totalScore: 0, tens: 0, xs: 0, nines: 0 }
  );
}

export function buildPrintableScorecardPages(
  session: SessionRecord
): PrintableScorecardRound[][] {
  const arrowsPerEnd = session.arrowsPerEnd ?? 6;
  const endsPerRound = arrowsPerEnd === 3 ? 10 : 6;
  const savedEndsByRound = new Map<number, EndRecord[]>();

  for (const end of session.ends) {
    const roundNumber = end.roundNumber ?? Math.floor((end.endNumber - 1) / endsPerRound) + 1;
    savedEndsByRound.set(roundNumber, [...(savedEndsByRound.get(roundNumber) ?? []), end]);
  }

  const plannedRounds = Math.ceil(session.plannedEnds / endsPerRound);
  const lastSavedRound = Math.max(0, ...savedEndsByRound.keys());
  const totalRounds = Math.max(1, plannedRounds, lastSavedRound);
  const rounds = Array.from({ length: totalRounds }, (_, index) => {
    const roundNumber = index + 1;
    const savedEnds = [...(savedEndsByRound.get(roundNumber) ?? [])]
      .sort((a, b) => a.endNumber - b.endNumber);
    const ends: Array<EndRecord | null> = Array.from({ length: endsPerRound }, () => null);

    for (const end of savedEnds) {
      const preferredSlot = (end.endNumber - 1) % endsPerRound;
      const slot = ends[preferredSlot] === null ? preferredSlot : ends.findIndex((entry) => entry === null);
      if (slot >= 0) ends[slot] = end;
    }

    const arrows = savedEnds.flatMap((end) => end.arrows);
    return {
      roundNumber,
      ends,
      totalScore: savedEnds.reduce((total, end) => total + end.totalScore, 0),
      tens: arrows.filter((arrow) => arrow.score === 10).length,
      xs: arrows.filter((arrow) => arrow.isX).length,
      nines: arrows.filter((arrow) => arrow.score === 9).length,
    };
  });

  const pages: PrintableScorecardRound[][] = [];
  for (let index = 0; index < rounds.length; index += 2) {
    pages.push(rounds.slice(index, index + 2));
  }
  return pages;
}
