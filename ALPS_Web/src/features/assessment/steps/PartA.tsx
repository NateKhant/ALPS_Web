import type { PublicItemBank } from "@/contracts";
import { PART_A_SCALE } from "@/config";

type Props = {
  partA: PublicItemBank["partA"];
  order: string[];
  answers: Record<string, number>;
  onAnswer: (id: string, value: number) => void;
  onNext: () => void;
};

export default function PartA({ partA, order, answers, onAnswer, onNext }: Props) {
  const byId = Object.fromEntries(partA.items.map((i) => [i.id, i]));
  const done = order.filter((id) => answers[id]).length;
  const points: number[] = [];
  for (let v = PART_A_SCALE.min; v <= PART_A_SCALE.max; v++) points.push(v);

  return (
    <section>
      <p className="eyebrow">Part A · AI use practices</p>
      <h1>How do you use generative AI?</h1>
      <p className="lead">
        For each statement, choose how often it is true for you, from {PART_A_SCALE.min} ({PART_A_SCALE.minLabel}) to{" "}
        {PART_A_SCALE.max} ({PART_A_SCALE.maxLabel}). There are no right or wrong answers.
      </p>

      <p className="stem-banner">{partA.stem}</p>

      <ol className="likert-list">
        {order.map((id, n) => (
          <li key={id} className="card likert">
            <p className="likert-text">
              <span className="num">{n + 1}.</span> {byId[id].text}
            </p>
            <div className="scale" role="radiogroup" aria-label={byId[id].text}>
              {points.map((v) => (
                <label key={v} className={`scale-pt ${answers[id] === v ? "checked" : ""}`}>
                  <input type="radio" name={id} checked={answers[id] === v} onChange={() => onAnswer(id, v)} />
                  <span>{v}</span>
                </label>
              ))}
            </div>
            <div className="scale-ends" aria-hidden="true">
              <span>{PART_A_SCALE.minLabel}</span>
              <span>{PART_A_SCALE.maxLabel}</span>
            </div>
          </li>
        ))}
      </ol>

      <div className="actions sticky-actions">
        <span className="muted small">{done} of {order.length} answered</span>
        <button className="btn btn-primary" disabled={done < order.length} onClick={onNext}>
          Continue
        </button>
      </div>
    </section>
  );
}
