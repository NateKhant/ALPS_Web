import { useCallback, useEffect, useRef, useState } from "react";
import { partA, partB } from "./data/items.js";
import { loadSession, saveSession, shuffle, postJson, LETTERS } from "./lib.js";
import Home from "./pages/Home.jsx";
import Info from "./pages/Info.jsx";
import PartA from "./pages/PartA.jsx";
import PartBIntro from "./pages/PartBIntro.jsx";
import PartB from "./pages/PartB.jsx";
import Results from "./pages/Results.jsx";
import Admin from "./pages/Admin.jsx";
import Header from "./components/Header.jsx";

// Steps only ever move forward. There is no UI to go back to an earlier step,
// and the browser Back button is neutralised while a test is in progress.
const ACTIVE_STEPS = ["info", "partA", "partBIntro", "partB"];

function newSession(sessionId) {
  const now = Date.now();
  return {
    step: "info",
    sessionId,
    demographics: { age: "", gender: "", university: "", major: "", aiCourse: null, aiFrequency: null },
    partA: {},
    partAOrder: shuffle(partA.items.map((i) => i.id)),
    partB: {},
    partBOrder: shuffle(partB.map((i) => i.id)),
    optionOrders: Object.fromEntries(partB.map((i) => [i.id, shuffle(LETTERS)])),
    current: 0,
    partBView: "item",
    timing: { clientStartedAt: now, infoStart: now, hiddenMs: 0, tabLeaves: 0 },
  };
}

export default function App() {
  if (window.location.pathname.replace(/\/+$/, "") === "/admin") return <Admin />;
  return <Test />;
}

function Test() {
  const [s, setS] = useState(() => loadSession());
  const step = s?.step ?? "home";

  useEffect(() => {
    saveSession(s);
  }, [s]);

  // Scroll to top when the step or the question changes.
  // (Block body on purpose: newer Chrome returns a Promise from scrollTo, which React would treat as a cleanup.)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step, s?.current, s?.partBView]);

  // Block the browser Back button during the test.
  const active = ACTIVE_STEPS.includes(step);
  useEffect(() => {
    if (!active) return;
    history.pushState({ alps: true }, "");
    const onPop = () => history.pushState({ alps: true }, "");
    const onUnload = (e) => {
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
  const hiddenAt = useRef(null);
  useEffect(() => {
    if (step !== "partB") return;
    const onVis = () => {
      if (document.hidden) {
        hiddenAt.current = Date.now();
        setS((p) => ({ ...p, timing: { ...p.timing, tabLeaves: (p.timing.tabLeaves || 0) + 1 } }));
      } else if (hiddenAt.current) {
        const gap = Date.now() - hiddenAt.current;
        hiddenAt.current = null;
        setS((p) => ({ ...p, timing: { ...p.timing, hiddenMs: (p.timing.hiddenMs || 0) + gap } }));
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [step]);

  const go = useCallback((next, timingKey) => {
    setS((p) => ({
      ...p,
      step: next,
      timing: timingKey ? { ...p.timing, [timingKey]: Date.now() } : p.timing,
    }));
  }, []);

  async function begin() {
    const { id } = await postJson("/api/start");
    setS(newSession(id));
  }

  async function submit() {
    const t = s.timing;
    const now = Date.now();
    const payload = {
      demographics: { ...s.demographics, age: Number(s.demographics.age) },
      partA: s.partA,
      partAOrder: s.partAOrder,
      partB: Object.fromEntries(
        s.partBOrder.map((id, idx) => {
          const r = s.partB[id];
          return [id, {
            response: r.response,
            confidence: r.response === "D" ? 0 : r.confidence,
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
        infoMs: t.partAStart - t.infoStart,
        partAMs: t.partBIntroStart - t.partAStart,
        partBMs: now - t.partBStart,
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
    const { scores } = await postJson("/api/submit", { id: s.sessionId, payload });
    setS((p) => ({ ...p, step: "results", scores }));
  }

  let page;
  switch (step) {
    case "home":
      page = <Home onStart={begin} />;
      break;
    case "info":
      page = (
        <Info
          value={s.demographics}
          onChange={(d) => setS((p) => ({ ...p, demographics: d }))}
          onNext={() => go("partA", "partAStart")}
        />
      );
      break;
    case "partA":
      page = (
        <PartA
          order={s.partAOrder}
          answers={s.partA}
          onAnswer={(id, v) => setS((p) => ({ ...p, partA: { ...p.partA, [id]: v } }))}
          onNext={() => go("partBIntro", "partBIntroStart")}
        />
      );
      break;
    case "partBIntro":
      page = <PartBIntro onStart={() => go("partB", "partBStart")} />;
      break;
    case "partB":
      page = <PartB s={s} setS={setS} onSubmit={submit} />;
      break;
    case "results":
      page = <Results scores={s.scores} onFinish={() => setS(null)} />;
      break;
    default:
      page = <Home onStart={begin} />;
  }

  return (
    <>
      <Header step={step} />
      <main className="container">{page}</main>
    </>
  );
}
