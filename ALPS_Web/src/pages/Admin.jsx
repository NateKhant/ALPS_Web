import { useEffect, useState } from "react";
import { Logo } from "../components/Header.jsx";

const PW_KEY = "alps-admin-pw";

function getPw() {
  try { return sessionStorage.getItem(PW_KEY) || ""; } catch { return ""; }
}
function setPw(v) {
  try { v ? sessionStorage.setItem(PW_KEY, v) : sessionStorage.removeItem(PW_KEY); } catch { /* ignore */ }
}

export default function Admin() {
  const [pw, setPwState] = useState(getPw);
  const [input, setInput] = useState("");
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  async function load(password) {
    setError("");
    const r = await fetch("/api/admin/stats", { headers: { "x-admin-password": password } });
    if (r.status === 401) {
      setPw("");
      setPwState("");
      setError("Wrong password.");
      return;
    }
    if (!r.ok) return setError("Could not load statistics.");
    setStats(await r.json());
    setPw(password);
    setPwState(password);
  }

  useEffect(() => {
    if (pw) load(pw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function download(format) {
    const r = await fetch(`/api/admin/export?format=${format}`, { headers: { "x-admin-password": pw } });
    if (!r.ok) return setError("Export failed.");
    const blob = await r.blob();
    const name = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "")?.[1] || `alps_${format}.csv`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-row">
          <div className="brand"><Logo /><span className="brand-name">ALPS · Admin</span></div>
        </div>
      </header>
      <main className="container">
        {!pw || !stats ? (
          <form className="card form" onSubmit={(e) => { e.preventDefault(); load(input); }}>
            <h1>Researcher login</h1>
            <div className="field">
              <label htmlFor="pw">Admin password</label>
              <input id="pw" type="password" className="input" value={input} onChange={(e) => setInput(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="actions"><button className="btn btn-primary" disabled={!input}>Log in</button></div>
            {error && <p className="error" role="alert">{error}</p>}
          </form>
        ) : (
          <section>
            <h1>Responses</h1>
            <div className="stat-grid">
              <Stat label="Started" value={stats.started} />
              <Stat label="Completed" value={stats.completed} />
              <Stat label="Not finished" value={stats.started - stats.completed} />
              <Stat label="Median time" value={stats.medianMinutes == null ? "–" : `${stats.medianMinutes.toFixed(1)} min`} />
              <Stat label="Mean total" value={stats.meanTotal == null ? "–" : `${stats.meanTotal.toFixed(1)} / ${stats.maxTotal}`} />
              <Stat label="Last submission" value={stats.lastSubmitted ? new Date(stats.lastSubmitted).toLocaleString() : "–"} />
            </div>
            <div className="card">
              <h2>Download data (completed tests)</h2>
              <p className="muted small">Wide: one row per student. Long: one row per student × item (for IRT / multilevel models).</p>
              <div className="actions start">
                <button className="btn btn-primary" onClick={() => download("wide")}>Wide CSV</button>
                <button className="btn btn-secondary" onClick={() => download("long")}>Long CSV</button>
                <button className="btn btn-ghost" onClick={() => load(pw)}>Refresh</button>
                <button className="btn btn-ghost" onClick={() => { setPw(""); setPwState(""); setStats(null); }}>Log out</button>
              </div>
              {error && <p className="error" role="alert">{error}</p>}
            </div>
          </section>
        )}
      </main>
    </>
  );
}

function Stat({ label, value }) {
  return (
    <div className="card stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}
