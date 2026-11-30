import { useState } from "react";
import type { PublicItemBank } from "@/contracts";
import { TEST_NAME, TEST_FULL_NAME, ESTIMATED_MINUTES } from "@/config";
import { Logo } from "@/components/Header";

export default function Home({ bank, onStart }: { bank: PublicItemBank; onStart: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      await onStart();
    } catch {
      setError("Could not reach the test server. Please check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <section className="hero">
      <div className="hero-mark"><Logo size={64} /></div>
      <h1 className="hero-title">{TEST_NAME}</h1>
      <p className="hero-sub">{TEST_FULL_NAME}</p>

      <div className="card">
        <p>This assessment looks at how students use AI and what they know about it. It has two parts:</p>
        <ul className="plain-list">
          <li><strong>Part A — AI use practices.</strong> {bank.partA.items.length} short statements about how you use generative AI. There are no right or wrong answers.</li>
          <li><strong>Part B — Knowledge test.</strong> {bank.partB.items.length} multiple-choice questions, shown one at a time.</li>
        </ul>
        <dl className="facts">
          <div><dt>Time</dt><dd>About {ESTIMATED_MINUTES} minutes, no time limit</dd></div>
          <div><dt>Privacy</dt><dd>Anonymous — we do not ask for your name or student ID</dd></div>
          <div><dt>At the end</dt><dd>You will see your score for each area</dd></div>
        </dl>
        <p className="muted small">Please answer on your own, without AI tools or web search. If you close the page by accident, reopen it on the same device and browser to continue.</p>
      </div>

      <button className="btn btn-primary btn-lg" onClick={start} disabled={busy}>
        {busy ? "Starting…" : "Start"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
