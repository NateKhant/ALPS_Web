import type { ReactNode } from "react";
import { GENDER_OPTIONS, FREQUENCY_OPTIONS } from "@/config";
import type { DemographicsDraft } from "../session";

type Props = { value: DemographicsDraft; onChange: (d: DemographicsDraft) => void; onNext: () => void };

export default function Info({ value, onChange, onNext }: Props) {
  const set = <K extends keyof DemographicsDraft>(k: K, v: DemographicsDraft[K]) => onChange({ ...value, [k]: v });
  const age = Number(value.age);
  const ageOk = value.age !== "" && Number.isInteger(age) && age >= 15 && age <= 99;
  const complete =
    ageOk &&
    value.gender &&
    value.university.trim() &&
    value.major.trim() &&
    value.aiCourse !== null &&
    value.aiFrequency !== null;

  return (
    <section>
      <h1>About you</h1>
      <p className="lead">All questions are required. Your answers are anonymous.</p>

      <form
        className="card form"
        onSubmit={(e) => {
          e.preventDefault();
          if (complete) onNext();
        }}
      >
        <div className="field">
          <label htmlFor="age">Age</label>
          <input
            id="age"
            type="number"
            inputMode="numeric"
            min={15}
            max={99}
            value={value.age}
            onChange={(e) => set("age", e.target.value)}
            className="input input-short"
          />
          {value.age !== "" && !ageOk && <p className="hint error">Please enter an age between 15 and 99.</p>}
        </div>

        <fieldset className="field">
          <legend>Gender</legend>
          <div className="choice-grid">
            {GENDER_OPTIONS.map((o) => (
              <Choice key={o.value} name="gender" checked={value.gender === o.value} onChange={() => set("gender", o.value)}>
                {o.label}
              </Choice>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="university">University</label>
          <input id="university" className="input" maxLength={200} autoComplete="organization"
            value={value.university} onChange={(e) => set("university", e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="major">Current major / program</label>
          <input id="major" className="input" maxLength={200} placeholder="e.g. Civil Engineering, Business Administration"
            value={value.major} onChange={(e) => set("major", e.target.value)} />
        </div>

        <fieldset className="field">
          <legend>Have you attended an AI-related course before?</legend>
          <div className="choice-grid two">
            <Choice name="aiCourse" checked={value.aiCourse === true} onChange={() => set("aiCourse", true)}>Yes</Choice>
            <Choice name="aiCourse" checked={value.aiCourse === false} onChange={() => set("aiCourse", false)}>No</Choice>
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>How often do you use generative AI tools (e.g., ChatGPT)?</legend>
          <div className="choice-list">
            {FREQUENCY_OPTIONS.map((o) => (
              <Choice key={o.value} name="aiFrequency" checked={value.aiFrequency === o.value} onChange={() => set("aiFrequency", o.value)}>
                {o.label}
              </Choice>
            ))}
          </div>
        </fieldset>

        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={!complete}>Continue to Part A</button>
        </div>
      </form>
    </section>
  );
}

type ChoiceProps = { name: string; checked: boolean; onChange: () => void; children: ReactNode; disabled?: boolean };

export function Choice({ name, checked, onChange, children, disabled }: ChoiceProps) {
  return (
    <label className={`choice ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} />
      <span>{children}</span>
    </label>
  );
}
