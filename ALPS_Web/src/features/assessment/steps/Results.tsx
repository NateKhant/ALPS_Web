import type { Scores } from "@/contracts";
import { CONSTRUCT_DESCRIPTIONS } from "@/config";

export default function Results({ scores, onFinish }: { scores: Scores; onFinish: () => void }) {
  return (
    <section>
      <p className="eyebrow">Results</p>
      <h1>Thank you for taking ALPS</h1>
      <p className="lead">Your answers have been saved. Here is your score in each area of the knowledge test.</p>

      <div className="card total">
        <span className="total-label">Total score</span>
        <span className="total-value">{scores.total}<span className="muted"> / {scores.max}</span></span>
      </div>

      <ul className="score-list">
        {scores.constructs.map((c) => (
          <li key={c.code} className="card score">
            <div className="score-head">
              <span className="score-name">{c.name}</span>
              <span className="score-val">{c.score} / {c.max}</span>
            </div>
            <div className="meter" role="img" aria-label={`${c.score} out of ${c.max}`}>
              <div className="meter-fill" style={{ width: `${(c.score / c.max) * 100}%` }} />
            </div>
            <p className="muted small">{CONSTRUCT_DESCRIPTIONS[c.code]}</p>
          </li>
        ))}
      </ul>

      <p className="muted small">Scores count correct answers only. "I don't know" counts as 0.</p>
      <div className="actions">
        <button className="btn btn-secondary" onClick={onFinish}>Finish</button>
      </div>
    </section>
  );
}
