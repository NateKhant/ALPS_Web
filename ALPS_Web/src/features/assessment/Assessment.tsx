"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, IDK, type Gender, type PublicItemBank, type SubmissionInput } from "@/contracts";
import Header from "@/components/Header";
import { callApi } from "@/lib/api-client";
import { loadSession, newSession, saveSession, type Session, type Step } from "./session";
import Home from "./steps/Home";
import Info from "./steps/Info";
import PartA from "./steps/PartA";
import PartBIntro from "./steps/PartBIntro";
import PartB from "./steps/PartB";
import Results from "./steps/Results";

// Steps only ever move forward. There is no UI to go back to an earlier step,
// and the browser Back button is neutralised while a test is in progress.
const ACTIVE_STEPS: string[] = ["info", "partA", "partBIntro", "partB"];

type TimingKey = "partAStart" | "partBIntroStart" | "partBStart";

export default function Assessment({ bank }: { bank: PublicItemBank }) {
  // The saved session lives in the browser, so it is read after the page has loaded.
  const [s, setS] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage does not exist while the server renders the page
    setS(loadSession());
    setReady(true);
  }, []);
  // Every change is written to the browser straight away; `saved` drives the status line in the header.
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser reports here whether the save worked
    if (ready) setSaved(saveSession(s));
  }, [s, ready]);

  const step = s?.step ?? "home";

  // Scroll to top when the step or the question changes.
  // (Block body on purpose: newer Chrome returns a Promise from scrollTo, which React would treat as a cleanup.)
  const question = s?.current;
  const view = s?.partBView;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step, question, view]);

  // Block the browser Back button during the test.
  const active = ACTIVE_STEPS.includes(step);
  useEffect(() => {
    if (!active) return;
    history.pushState({ alps: true }, "");
    const onPop = () => history.pushState({ alps: true }, "");
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [active]);

  // Count tab switches / app switches during the knowledge test.
  const hiddenAt = useRef<number | null>(null);
  useEffect(() => {
    if (step !== "partB") return;
    const onVis = () => {
      if (document.hidden) {
        hiddenAt.current = Date.now();
        setS((p) => p && { ...p, timing: { ...p.timing, tabLeaves: (p.timing.tabLeaves || 0) + 1 } });
      } else if (hiddenAt.current) {
        const gap = Date.now() - hiddenAt.current;
        hiddenAt.current = null;
        setS((p) => p && { ...p, timing: { ...p.timing, hiddenMs: (p.timing.hiddenMs || 0) + gap } });
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [step]);

  const go = useCallback((next: Step, timingKey: TimingKey) => {
    setS((p) => p && { ...p, step: next, timing: { ...p.timing, [timingKey]: Date.now() } });
  }, []);

  async function begin() {
    const { id } = await callApi(api.startSession, {});
    setS(newSession(id, bank));
  }

  async function submit() {
    if (!s) return;
    const t = s.timing;
    const now = Date.now();
    const payload: SubmissionInput = {
      demographics: {
        age: Number(s.demographics.age),
        gender: s.demographics.gender as Gender,
        university: s.demographics.university,
        major: s.demographics.major,
        aiCourse: s.demographics.aiCourse as boolean,
        aiFrequency: s.demographics.aiFrequency as number,
      },
      partA: s.partA,
      partAOrder: s.partAOrder,
      partB: Object.fromEntries(
        s.partBOrder.map((id, idx) => {
          const r = s.partB[id];
          return [id, {
            response: r.response!,
            confidence: r.response === IDK ? 0 : r.confidence,
            firstResponse: r.firstResponse,
            changes: r.changes || 0,
            visits: r.visits || 0,
            timeMs: Math.round(r.timeMs || 0),
            flagged: !!r.flagged,
            position: idx + 1,
            optionOrder: s.optionOrders[id].join(""),
          }];
        })
      ),
      timing: {
        clientStartedAt: new Date(t.clientStartedAt).toISOString(),
        infoMs: t.partAStart! - t.infoStart,
        partAMs: t.partBIntroStart! - t.partAStart!,
        partBMs: now - t.partBStart!,
        totalMs: now - t.clientStartedAt,
        hiddenMs: t.hiddenMs || 0,
        tabLeaves: t.tabLeaves || 0,
      },
      device: {
        screenW: window.screen?.width,
        screenH: window.screen?.height,
        touch: "ontouchstart" in window || navigator.maxTouchPoints > 0,
      },
    };
    const { scores } = await callApi(api.submitSession, { id: s.sessionId, payload });
    setS((p) => p && { ...p, step: "results", scores });
  }

  let page = null;
  if (!ready) {
    page = null;
  } else if (!s) {
    page = <Home bank={bank} onStart={begin} />;
  } else if (s.step === "info") {
    page = (
      <Info
        value={s.demographics}
        onChange={(d) => setS((p) => p && { ...p, demographics: d })}
        onNext={() => go("partA", "partAStart")}
      />
    );
  } else if (s.step === "partA") {
    page = (
      <PartA
        partA={bank.partA}
        order={s.partAOrder}
        answers={s.partA}
        onAnswer={(id, v) => setS((p) => p && { ...p, partA: { ...p.partA, [id]: v } })}
        onNext={() => go("partBIntro", "partBIntroStart")}
      />
    );
  } else if (s.step === "partBIntro") {
    page = <PartBIntro itemCount={bank.partB.items.length} onStart={() => go("partB", "partBStart")} />;
  } else if (s.step === "partB") {
    page = <PartB items={bank.partB.items} s={s} setS={setS} onSubmit={submit} />;
  } else if (s.step === "results" && s.scores) {
    page = <Results scores={s.scores} onFinish={() => setS(null)} />;
  } else {
    page = <Home bank={bank} onStart={begin} />;
  }

  return (
    <>
      <Header step={step} saved={active ? saved : undefined} />
      <main className="container">{page}</main>
    </>
  );
}
