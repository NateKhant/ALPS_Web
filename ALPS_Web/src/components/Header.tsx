import { TEST_NAME } from "@/config";

const STEPS = [
  { key: "info", label: "About you" },
  { key: "partA", label: "Part A" },
  { key: "partB", label: "Part B" },
  { key: "results", label: "Results" },
];

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <path d="M2 27 L12 10 L17 18 L21 12 L30 27 Z" fill="currentColor" opacity="0.9" />
      <path d="M12 10 L14.6 14.4 L12.8 13.4 L11 15 L9.6 14.3 Z" fill="var(--surface)" />
      <path d="M21 12 L23.2 15.7 L21.6 15 L20.2 16.2 L19.4 15.3 Z" fill="var(--surface)" />
    </svg>
  );
}

/** `saved` is shown as a status line while a test is in progress; leave it undefined to hide the line. */
export default function Header({ step, saved }: { step: string; saved?: boolean }) {
  const current = step === "partBIntro" ? "partB" : step;
  const idx = STEPS.findIndex((x) => x.key === current);
  return (
    <header className="site-header">
      <div className="container header-row">
        <div className="brand">
          <Logo />
          <span className="brand-name">{TEST_NAME}</span>
        </div>
        {idx >= 0 && (
          <ol className="steps" aria-label="Progress">
            {STEPS.map((x, i) => (
              <li key={x.key} className={i < idx ? "done" : i === idx ? "now" : ""} aria-current={i === idx ? "step" : undefined}>
                <span className="dot" />
                <span className="step-label">{x.label}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {saved !== undefined && (
        <p className={`save-status ${saved ? "" : "save-status-warn"}`} role="status">
          {saved
            ? "✓ Your answers are saved on this device"
            : "Your answers can't be saved on this device. Keep this page open until you submit."}
        </p>
      )}
    </header>
  );
}
