import type { SessionRecord } from '../lib/types';
import { isIndoorSession } from '../lib/statistics';
import { buildPrintableScorecardPages, summarizePrintableScorecardRounds } from '../lib/scorecard';

type PrintableScorecardProps = {
  session: SessionRecord;
  onClose: () => void;
};

export default function PrintableScorecard({ session, onClose }: PrintableScorecardProps) {
  const arrowsPerEnd = session.arrowsPerEnd ?? 6;
  const indoor = isIndoorSession(session);
  const pages = buildPrintableScorecardPages(session);

  return (
    <main className="printable-scorecard-page">
      <div className="printable-scorecard-controls">
        <button type="button" onClick={onClose}>Back to sessions</button>
        <button type="button" className="primary" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
        <span>Choose “Save as PDF” in the print dialog to download a PDF.</span>
      </div>

      {pages.map((rounds, pageIndex) => {
        const priorRounds = pages.slice(0, pageIndex).flat();
        const cumulativeRounds = [...priorRounds, ...rounds];
        const cumulative = summarizePrintableScorecardRounds(cumulativeRounds);

        return (
          <article className="printable-scorecard-sheet" key={pageIndex}>
            <header className="printable-scorecard-header">
              <div className="printable-scorecard-brand">
                <img
                  className="printable-scorecard-logo"
                  src="/arxform-logo.svg"
                  alt="ARXFORM Archery Performance"
                />
                <h1>Training scorecard</h1>
              </div>
              <strong>{session.sessionType}</strong>
            </header>

            <section className="printable-scorecard-details">
              <div><span>Date</span><strong>{new Date(session.date).toLocaleDateString()}</strong></div>
              <div><span>Target</span><strong>{session.targetType}</strong></div>
              <div><span>Distance</span><strong>{session.distance} m</strong></div>
              <div><span>Face size</span><strong>{session.targetSize}</strong></div>
              <div><span>Bow division</span><strong>{session.bowDivision}</strong></div>
              <div><span>Arrows per end</span><strong>{arrowsPerEnd}</strong></div>
            </section>

            <div className="printable-scorecard-rounds">
              {rounds.map((round) => (
                <section className="printable-scorecard-round" key={round.roundNumber}>
                  <h2>Round {round.roundNumber}</h2>
                  <table className="printable-scorecard-table">
                    <thead>
                      <tr>
                        <th>End</th>
                        {Array.from({ length: arrowsPerEnd }, (_, index) => <th key={index}>Arrow {index + 1}</th>)}
                        <th>End total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {round.ends.map((end, endIndex) => (
                        <tr key={endIndex}>
                          <th>{endIndex + 1}</th>
                          {Array.from({ length: arrowsPerEnd }, (_, arrowIndex) => {
                            const arrow = end?.arrows[arrowIndex];
                            return <td key={arrowIndex}>{arrow ? (arrow.isX ? 'X' : arrow.score) : ''}</td>;
                          })}
                          <td>{end?.totalScore ?? ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="printable-scorecard-round-total">
                    <strong>Round total</strong>
                    <strong>{round.totalScore}</strong>
                    {indoor ? (
                      <>
                        <span>9s</span><strong>{round.nines}</strong>
                        <span>10s</span><strong>{round.tens}</strong>
                      </>
                    ) : (
                      <>
                        <span>10s</span><strong>{round.tens}</strong>
                        <span>Xs</span><strong>{round.xs}</strong>
                      </>
                    )}
                  </div>

                  <div className="printable-scorecard-signatures" aria-label={`Round ${round.roundNumber} signatures`}>
                    <div><span>Archer’s signature</span><i /></div>
                    <div><span>Scorer’s signature</span><i /></div>
                  </div>
                </section>
              ))}
            </div>

            <table className="printable-scorecard-summary">
              <thead>
                <tr>
                  <th>Round summary</th>
                  <th>Total score</th>
                  {indoor ? <><th>9s</th><th>10s</th></> : <><th>10s</th><th>Xs</th></>}
                </tr>
              </thead>
              <tbody>
                {rounds.map((round) => (
                  <tr key={round.roundNumber}>
                    <th>Round {round.roundNumber}</th>
                    <td>{round.totalScore}</td>
                    {indoor ? <><td>{round.nines}</td><td>{round.tens}</td></> : <><td>{round.tens}</td><td>{round.xs}</td></>}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Cumulative total</th>
                  <td>{cumulative.totalScore}</td>
                  {indoor ? <><td>{cumulative.nines}</td><td>{cumulative.tens}</td></> : <><td>{cumulative.tens}</td><td>{cumulative.xs}</td></>}
                </tr>
              </tfoot>
            </table>
          </article>
        );
      })}
    </main>
  );
}
