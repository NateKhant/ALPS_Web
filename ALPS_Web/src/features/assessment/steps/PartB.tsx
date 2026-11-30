import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { IDK, type PublicPartBItem, type ResponseKey } from "@/contracts";
import { isComplete, type ItemState, type Session } from "../session";

type Props = {
  items: PublicPartBItem[];
  s: Session;
  setS: Dispatch<SetStateAction<Session | null>>;
  onSubmit: () => Promise<void>;
};
type Responses = Record<string, ItemState>;

const DISPLAY = ["A", "B", "C"];
const FLUSH_EVERY_MS = 5000; // save item time regularly so a reload loses at most a few seconds

export default function PartB({ items, s, setS, onSubmit }: Props) {
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const order = s.partBOrder;
  const view = s.partBView;
  const current = s.current;
  const [showPalette, setShowPalette] = useState(false);

  const updateItem = (id: string, fn: (r: ItemState) => ItemState) =>
    setS((p) => p && { ...p, partB: { ...p.partB, [id]: fn(p.partB[id] || {}) } });
  const goTo = (idx: number) => {
    setShowPalette(false);
    setS((p) => p && { ...p, current: idx, partBView: "item" });
  };
  const toReview = () => {
    setShowPalette(false);
    setS((p) => p && { ...p, partBView: "review" });
  };

  // Time on item: counts only while the item is on screen and the tab is visible.
  useEffect(() => {
    if (view !== "item") return;
    const id = order[current];
    updateItem(id, (r) => ({ ...r, visits: (r.visits || 0) + 1 }));
    let startedAt: number | null = document.hidden ? null : performance.now();
    const flush = () => {
      if (startedAt == null) return;
      const dt = performance.now() - startedAt;
      startedAt = null;
      updateItem(id, (r) => ({ ...r, timeMs: (r.timeMs || 0) + dt }));
    };
    const onVis = () => {
      if (document.hidden) flush();
      else startedAt = performance.now();
    };
    const timer = setInterval(() => {
      if (startedAt != null) {
        flush();
        startedAt = performance.now();
      }
    }, FLUSH_EVERY_MS);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, view]);

  const palette = (
    <Palette order={order} responses={s.partB} current={view === "item" ? current : -1} onPick={goTo} />
  );

  if (view === "review") {
    return <Review order={order} responses={s.partB} palette={palette} onPick={goTo} onSubmit={onSubmit} />;
  }

  const id = order[current];
  const item = byId[id];
  const r = s.partB[id] || {};
  const optionOrder = s.optionOrders[id];
  const isIdk = r.response === IDK;
  const complete = isComplete(r);
  const isLast = current === order.length - 1;
  const answeredCount = order.filter((x) => isComplete(s.partB[x])).length;

  function choose(letter: ResponseKey) {
    updateItem(id, (prev) => {
      const changed = prev.response && prev.response !== letter;
      let confidence = prev.confidence ?? null;
      // Confidence is not asked for "I don't know"; switching from "I don't know" to an answer asks again.
      if (letter === IDK || prev.response === IDK) confidence = null;
      return {
        ...prev,
        response: letter,
        firstResponse: prev.firstResponse ?? letter,
        changes: (prev.changes || 0) + (changed ? 1 : 0),
        confidence,
      };
    });
  }

  return (
    <section className="item-page">
      <div className="item-top">
        <span className="q-count">Question {current + 1} <span className="muted">of {order.length}</span></span>
        <div className="item-tools">
          <button
            className={`btn btn-ghost btn-sm ${r.flagged ? "flag-on" : ""}`}
            aria-pressed={!!r.flagged}
            onClick={() => updateItem(id, (p) => ({ ...p, flagged: !p.flagged }))}
          >
            <FlagIcon /> {r.flagged ? "Flagged" : "Flag"}
          </button>
          <button className="btn btn-ghost btn-sm" aria-expanded={showPalette} onClick={() => setShowPalette((v) => !v)}>
            <GridIcon /> All questions
          </button>
        </div>
      </div>
      <div className="progress" aria-hidden="true">
        <div className="progress-bar" style={{ width: `${(answeredCount / order.length) * 100}%` }} />
      </div>

      {showPalette && <div className="card palette-card">{palette}<p className="muted small">{answeredCount} of {order.length} answered</p></div>}

      <div className="card question-card">
        <p className="stem">{item.stem}</p>

        <div className="options" role="radiogroup" aria-label="Answer options">
          {optionOrder.map((key, idx) => {
            const text = item.options.find((o) => o.key === key)?.text;
            return (
              <Option key={key} name={id} checked={r.response === key} onChange={() => choose(key)} letter={DISPLAY[idx]}>
                {text}
              </Option>
            );
          })}
          <Option name={id} checked={isIdk} onChange={() => choose(IDK)} letter="D" idk>
            I don't know
          </Option>
        </div>

        <fieldset className={`confidence ${isIdk ? "is-disabled" : ""}`} disabled={isIdk || !r.response}>
          <legend>How confident are you in your answer?</legend>
          <div className="choice-grid two">
            {([
              [1, "Confident"],
              [0, "Not confident"],
            ] as const).map(([v, label]) => (
              <label key={v} className={`choice ${!isIdk && r.confidence === v ? "checked" : ""}`}>
                <input
                  type="radio"
                  name={`${id}-conf`}
                  checked={!isIdk && r.confidence === v}
                  onChange={() => updateItem(id, (p) => ({ ...p, confidence: v }))}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          {isIdk && <p className="hint">Not needed when you choose "I don't know".</p>}
          {!r.response && <p className="hint">Choose an answer first.</p>}
        </fieldset>
      </div>

      <div className="actions nav-actions">
        <button className="btn btn-secondary" disabled={current === 0} onClick={() => goTo(current - 1)}>
          ← Previous
        </button>
        {isLast ? (
          <button className="btn btn-primary" disabled={!complete} onClick={toReview}>Review answers →</button>
        ) : (
          <button className="btn btn-primary" disabled={!complete} onClick={() => goTo(current + 1)}>Next →</button>
        )}
      </div>
      {answeredCount === order.length && !isLast && (
        <p className="center small"><button className="link" onClick={toReview}>All questions answered — go to review</button></p>
      )}
    </section>
  );
}

type OptionProps = { name: string; checked: boolean; onChange: () => void; letter: string; idk?: boolean; children: ReactNode };

function Option({ name, checked, onChange, letter, idk, children }: OptionProps) {
  return (
    <label className={`option ${checked ? "checked" : ""} ${idk ? "option-idk" : ""}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span className="option-letter">{letter}</span>
      <span className="option-text">{children}</span>
    </label>
  );
}

type PaletteProps = { order: string[]; responses: Responses; current: number; onPick: (idx: number) => void };

function Palette({ order, responses, current, onPick }: PaletteProps) {
  return (
    <div className="palette" role="list">
      {order.map((id, idx) => {
        const r = responses[id];
        const cls = [
          "pal",
          isComplete(r) ? "pal-done" : r?.response ? "pal-partial" : "",
          r?.flagged ? "pal-flag" : "",
          idx === current ? "pal-now" : "",
        ].join(" ");
        const state = isComplete(r) ? "answered" : "not answered";
        return (
          <button key={id} role="listitem" className={cls} onClick={() => onPick(idx)}
            aria-label={`Question ${idx + 1}, ${state}${r?.flagged ? ", flagged" : ""}`}>
            {idx + 1}
          </button>
        );
      })}
    </div>
  );
}

type ReviewProps = {
  order: string[];
  responses: Responses;
  palette: ReactNode;
  onPick: (idx: number) => void;
  onSubmit: () => Promise<void>;
};

function Review({ order, responses, palette, onPick, onSubmit }: ReviewProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const missing = order.map((id, i) => [id, i] as const).filter(([id]) => !isComplete(responses[id]));
  const flagged = order.map((id, i) => [id, i] as const).filter(([id]) => responses[id]?.flagged);

  async function send() {
    setBusy(true);
    setError("");
    try {
      await onSubmit();
    } catch (e) {
      setError(`Your answers were not sent (${e instanceof Error ? e.message : "unknown error"}). They are still saved on this device — please try again.`);
      setBusy(false);
    }
  }

  return (
    <section>
      <p className="eyebrow">Part B · Knowledge test</p>
      <h1>Review your answers</h1>
      <p className="lead">Tap a number to go back to that question.</p>

      <div className="card">
        {palette}
        <div className="legend small muted">
          <span><i className="sw sw-done" /> Answered</span>
          <span><i className="sw sw-todo" /> Not answered</span>
          <span><i className="sw sw-flag" /> Flagged</span>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="notice notice-warn" role="status">
          {missing.length === 1 ? "1 question is" : `${missing.length} questions are`} not finished:{" "}
          {missing.map(([, i]) => (
            <button key={i} className="link" onClick={() => onPick(i)}>{i + 1}</button>
          ))}
          . Every question needs an answer (and a confidence rating, unless you chose "I don't know").
        </div>
      )}
      {flagged.length > 0 && missing.length === 0 && (
        <div className="notice" role="status">
          You flagged {flagged.length === 1 ? "question" : "questions"}{" "}
          {flagged.map(([, i]) => (
            <button key={i} className="link" onClick={() => onPick(i)}>{i + 1}</button>
          ))}
          . You can still check {flagged.length === 1 ? "it" : "them"} before submitting.
        </div>
      )}

      {!confirming ? (
        <div className="actions">
          <button className="btn btn-primary btn-lg" disabled={missing.length > 0} onClick={() => setConfirming(true)}>
            Submit test
          </button>
        </div>
      ) : (
        <div className="card confirm" role="alertdialog" aria-labelledby="confirm-title">
          <p id="confirm-title"><strong>Submit now?</strong> You won't be able to change your answers after this.</p>
          <div className="actions">
            <button className="btn btn-secondary" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy} onClick={send}>{busy ? "Submitting…" : "Yes, submit"}</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}

function FlagIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 1.5v13M3 2.5h8.5l-1.8 3 1.8 3H3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      {[2, 7, 12].flatMap((x) => [2, 7, 12].map((y) => <rect key={`${x}${y}`} x={x - 0.5} y={y - 0.5} width="3" height="3" rx="0.6" fill="currentColor" />))}
    </svg>
  );
}
