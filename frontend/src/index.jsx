import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import "./index.css";

/* ------------------------------------------------------------------ */
/*  Config                                                             */
/* ------------------------------------------------------------------ */

// Base URL of the FastAPI backend (python -m uvicorn main:app --port 2200)
const API_BASE_URL = "https://mental-health-model-sth9.onrender.com";

// The model's mental health score is treated as a 0–10 scale for the
// gauge fill. Adjust MAX_SCORE if your trained model outputs a
// different range (e.g. 0–100).
const MAX_SCORE = 10;

const GENDER_OPTIONS = ["Male", "Female"];
const ACADEMIC_LEVEL_OPTIONS = ["Undergraduate", "Graduate", "High School"];
const PLATFORM_OPTIONS = [
  "Facebook",
  "LinkedIn",
  "Instagram",
  "Snapchat",
  "Twitter",
  "YouTube",
  "TikTok",
  "LINE",
  "KakaoTalk",
  "VKontakte",
  "WhatsApp",
  "WeChat",
];
const PURPOSE_OPTIONS = ["Networking", "Education", "Entertainment", "News"];
const STRESS_OPTIONS = ["Low", "Medium", "High", "Very High"];
const TOP_COUNTRIES = [
  "India",
  "USA",
  "Canada",
  "Australia",
  "UK",
  "Germany",
  "Mexico",
  "Turkey",
  "France",
  "Other",
];

const INITIAL_FORM = {
  age: "",
  gender: "",
  country: "",
  academic_level: "",
  most_used_platform: "",
  purpose_of_use: "",
  avg_daily_usage_hours: "",
  daily_unlocks: "",
  study_hours: "",
  physical_activity_hours: "",
  sleep_hours_per_night: "",
  stress_Level: "",
};

/* ------------------------------------------------------------------ */
/*  Small utilities                                                    */
/* ------------------------------------------------------------------ */

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

/**
 * Validates the form against the same constraints as the StudentData
 * pydantic model, so bad requests are caught before hitting the API.
 */
function validate(form) {
  const errors = {};

  const age = Number(form.age);
  if (form.age === "" || Number.isNaN(age)) errors.age = "Age is required.";
  else if (age < 10 || age > 100)
    errors.age = "Age must be between 10 and 100.";

  if (!form.gender) errors.gender = "Select a gender.";
  if (!form.country.trim()) errors.country = "Country is required.";
  if (!form.academic_level) errors.academic_level = "Select an academic level.";
  if (!form.most_used_platform)
    errors.most_used_platform = "Select a platform.";
  if (!form.purpose_of_use) errors.purpose_of_use = "Select a purpose.";
  if (!form.stress_Level) errors.stress_Level = "Select a stress level.";

  const hourFields = [
    ["avg_daily_usage_hours", "Daily usage hours"],
    ["study_hours", "Study hours"],
    ["physical_activity_hours", "Physical activity hours"],
    ["sleep_hours_per_night", "Sleep hours"],
  ];
  hourFields.forEach(([key, label]) => {
    const val = Number(form[key]);
    if (form[key] === "" || Number.isNaN(val))
      errors[key] = `${label} is required.`;
    else if (val < 0 || val > 24)
      errors[key] = `${label} must be between 0 and 24.`;
  });

  const unlocks = Number(form.daily_unlocks);
  if (form.daily_unlocks === "" || Number.isNaN(unlocks))
    errors.daily_unlocks = "Daily unlocks is required.";
  else if (unlocks < 0)
    errors.daily_unlocks = "Daily unlocks cannot be negative.";
  else if (!Number.isInteger(unlocks))
    errors.daily_unlocks = "Daily unlocks must be a whole number.";

  return errors;
}

/** Maps FastAPI's 422 { detail: [{ loc, msg }] } shape to field errors. */
function mapApiValidationErrors(detail) {
  const errors = {};
  if (!Array.isArray(detail)) return errors;
  detail.forEach((item) => {
    const field = item.loc?.[item.loc.length - 1];
    if (field) errors[field] = item.msg;
  });
  return errors;
}

function scoreTone(score) {
  const pct = score / MAX_SCORE;
  if (pct >= 0.65)
    return {
      color: "#2F6F5E",
      label: "Thriving",
      bg: "bg-sage-50",
      ring: "text-sage-600",
    };
  if (pct >= 0.35)
    return {
      color: "#E8A33D",
      label: "Steady, watch the load",
      bg: "bg-amber-400/10",
      ring: "text-amber-500",
    };
  return {
    color: "#C1584B",
    label: "Needs attention",
    bg: "bg-clay-400/10",
    ring: "text-clay-500",
  };
}

/* ------------------------------------------------------------------ */
/*  Reusable field components                                          */
/* ------------------------------------------------------------------ */

function FieldShell({ label, htmlFor, error, hint, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-sm font-medium text-ink/80 font-body"
      >
        {label}
      </label>
      {children}
      <div className="min-h-[1rem]">
        {error ? (
          <p className="text-xs text-clay-600 font-body">{error}</p>
        ) : hint ? (
          <p className="text-xs text-muted font-body">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

function TextInput({
  label,
  name,
  value,
  onChange,
  error,
  placeholder,
  list,
  hint,
}) {
  return (
    <FieldShell label={label} htmlFor={name} error={error} hint={hint}>
      <input
        id={name}
        name={name}
        list={list}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete="off"
        className={cx(
          "w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm font-body text-ink outline-none transition",
          "focus:ring-2 focus:ring-sage-600/30 focus:border-sage-600",
          error ? "border-clay-500" : "border-line",
        )}
      />
    </FieldShell>
  );
}

function NumberInput({
  label,
  name,
  value,
  onChange,
  error,
  min,
  max,
  step = 1,
  unit,
}) {
  return (
    <FieldShell
      label={label}
      htmlFor={name}
      error={error}
      hint={unit ? `Range: ${min}–${max} ${unit}` : `Range: ${min}–${max}`}
    >
      <input
        id={name}
        name={name}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        placeholder="0"
        className={cx(
          "w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm font-mono text-ink outline-none transition",
          "focus:ring-2 focus:ring-sage-600/30 focus:border-sage-600",
          error ? "border-clay-500" : "border-line",
        )}
      />
    </FieldShell>
  );
}

function SelectInput({
  label,
  name,
  value,
  onChange,
  error,
  options,
  placeholder = "Select…",
}) {
  return (
    <FieldShell label={label} htmlFor={name} error={error}>
      <div className="relative">
        <select
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          className={cx(
            "w-full appearance-none rounded-lg border bg-white px-3.5 py-2.5 text-sm font-body text-ink outline-none transition",
            "focus:ring-2 focus:ring-sage-600/30 focus:border-sage-600",
            error ? "border-clay-500" : "border-line",
            !value && "text-muted",
          )}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((opt) => (
            <option key={opt} value={opt} className="text-ink">
              {opt}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M6 9l6 6 6-6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------------------------ */
/*  Layout building blocks                                             */
/* ------------------------------------------------------------------ */

function SectionCard({ eyebrow, title, children }) {
  return (
    <section className="rounded-2xl border border-line bg-white/70 p-6 shadow-soft sm:p-7">
      <div className="mb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-sage-600">
          {eyebrow}
        </p>
        <h2 className="font-display text-xl text-ink">{title}</h2>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Gauge — the signature element                                      */
/* ------------------------------------------------------------------ */

function describeArc(cx, cy, r, startAngle, endAngle) {
  const polarToCartesian = (angle) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };
  const start = polarToCartesian(endAngle);
  const end = polarToCartesian(startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

function pointAtAngle(cx, cy, r, angle) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function Gauge({ score }) {
  const [animated, setAnimated] = useState(0);

  useEffect(() => {
    if (score == null) {
      setAnimated(0);
      return;
    }
    let frame;
    const duration = 900;
    const start = performance.now();
    const from = 0;
    const to = Math.max(0, Math.min(score, MAX_SCORE));
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimated(from + (to - from) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  const pct = Math.max(0, Math.min(animated / MAX_SCORE, 1));
  const startAngle = -90;
  const endAngle = 90;
  const sweep = startAngle + pct * (endAngle - startAngle);
  const tone = scoreTone(score ?? 0);

  // const trackPath = describeArc(110, 110, 92, startAngle, endAngle);
  // const fillPath = describeArc(110, 110, 92, startAngle, sweep);

  // Zone boundaries: 0–35% red, 35–65% amber, 65–100% green
  const redEnd = startAngle + 0.35 * (endAngle - startAngle);
  const amberEnd = startAngle + 0.65 * (endAngle - startAngle);

  const redPath = describeArc(110, 110, 92, startAngle, redEnd);
  const amberPath = describeArc(110, 110, 92, redEnd, amberEnd);
  const greenPath = describeArc(110, 110, 92, amberEnd, endAngle);

  const needleTip = pointAtAngle(110, 110, 74, sweep);

  return (
    <div className="relative mx-auto w-[220px]">
      {/* <svg viewBox="0 0 220 130" className="w-full overflow-visible">
        <path
          d={trackPath}
          fill="none"
          stroke="#E1E8E3"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d={fillPath}
          fill="none"
          stroke={tone.color}
          strokeWidth="16"
          strokeLinecap="round"
          style={{ transition: "stroke 0.4s ease" }}
        />
      </svg> */}

      <svg viewBox="0 0 220 130" className="w-full overflow-visible">
        <path
          d={redPath}
          fill="none"
          stroke="#C1584B"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d={amberPath}
          fill="none"
          stroke="#E8A33D"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d={greenPath}
          fill="none"
          stroke="#2F6F5E"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <line
          x1="110"
          y1="110"
          x2={needleTip.x}
          y2={needleTip.y}
          stroke="white"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ transition: "all 0.4s ease" }}
        />
        <circle
          cx="110"
          cy="110"
          r="6"
          fill="white"
          stroke={tone.color}
          strokeWidth="2"
        />
      </svg>
      {/* <div className="absolute inset-x-0 bottom-2 flex flex-col items-center">
        <span className="font-mono text-4xl font-semibold text-white tabular-nums">
          {score == null ? "—" : animated.toFixed(1)}
        </span>
        <span className="font-body text-[11px] uppercase tracking-wide text-muted">
          out of {MAX_SCORE}
        </span>
      </div> */}

      <div className="absolute inset-x-0 bottom-[-10px] flex flex-col items-center">
        <span className="font-mono text-5xl font-bold text-white tabular-nums">
          {score == null ? "—" : animated.toFixed(1)}
        </span>
        <span className="font-body text-[11px] uppercase tracking-wide text-muted mt-1">
          <h1>out of {MAX_SCORE}</h1>
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Result panel                                                       */
/* ------------------------------------------------------------------ */

function ResultPanel({ status, score, errorMessage }) {
  const tone = score != null ? scoreTone(score) : null;

  return (
    <div className="sticky top-6 rounded-2xl border border-sage-900/10 bg-gradient-to-b from-sage-900 to-[#0E251F] p-7 text-mist shadow-lift">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-sage-100/60">
        Prediction
      </p>
      <h2 className="font-display text-2xl text-white">Wellbeing score</h2>
      <p className="mt-1 font-body text-sm text-sage-100/70">
        Based on the habits you enter, MindPulse estimates a mental health
        score.
      </p>

      <div className="mt-6 rounded-xl bg-mist/[0.04] p-6">
        {status === "loading" ? (
          <div className="flex flex-col items-center gap-4 py-6">
            <span className="relative flex h-14 w-14 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400/40" />
              <span className="relative inline-flex h-9 w-9 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
            </span>
            <p className="font-body text-sm text-sage-100/70">
              Scoring your responses… (first request may take up to a minute if
              the server was idle)
            </p>
          </div>
        ) : status === "error" ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-clay-500/15">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                  stroke="#E28A7D"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <p className="font-body text-sm text-clay-400/90">{errorMessage}</p>
          </div>
        ) : status === "success" ? (
          <div className="animate-fade-up">
            <Gauge score={score} />
            <div className="mt-4 text-center">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-body text-xs font-medium"
                style={{
                  backgroundColor: `${tone.color}22`,
                  color: tone.color,
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: tone.color }}
                />
                {tone.label}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Gauge score={null} />
            <p className="font-body text-sm text-sage-100/60">
              Fill in the form and run a prediction to see the score here.
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-sage-100/40">
          Endpoint
        </p>
        <p className="font-mono text-xs text-sage-100/70 break-all">
          POST {API_BASE_URL}/predict
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  App                                                                 */
/* ------------------------------------------------------------------ */

function App() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [score, setScore] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  const countryList = useMemo(() => TOP_COUNTRIES, []);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatus("idle");
      const firstKey = Object.keys(validationErrors)[0];
      document
        .getElementById(firstKey)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setStatus("loading");
    setErrorMessage("");

    const payload = {
      age: Number(form.age),
      gender: form.gender,
      country: form.country.trim(),
      academic_level: form.academic_level,
      most_used_platform: form.most_used_platform,
      purpose_of_use: form.purpose_of_use,
      avg_daily_usage_hours: Number(form.avg_daily_usage_hours),
      daily_unlocks: Number(form.daily_unlocks),
      study_hours: Number(form.study_hours),
      physical_activity_hours: Number(form.physical_activity_hours),
      sleep_hours_per_night: Number(form.sleep_hours_per_night),
      stress_Level: form.stress_Level,
    };

    try {
      const response = await axios.post(`${API_BASE_URL}/predict`, payload, {
        headers: { "Content-Type": "application/json" },
        timeout: 60000,
      });
      setScore(response.data.predicted_mental_health_score);
      setStatus("success");
    } catch (err) {
      if (err.response?.status === 422 && err.response.data?.detail) {
        const apiErrors = mapApiValidationErrors(err.response.data.detail);
        setErrors((prev) => ({ ...prev, ...apiErrors }));
        setErrorMessage("Please fix the highlighted fields and try again.");
      } else if (err.response) {
        setErrorMessage(
          `Server error (${err.response.status}). Please try again.`,
        );
      } else if (err.request) {
        setErrorMessage(
          "The server is waking up (free hosting sleeps when idle) — this can take up to a minute. Please try again in a moment.",
        );
      } else {
        setErrorMessage("Something went wrong while sending your data.");
      }
      setStatus("error");
    }
  }

  function handleReset() {
    setForm(INITIAL_FORM);
    setErrors({});
    setStatus("idle");
    setScore(null);
    setErrorMessage("");
  }

  return (
    <div className="min-h-screen bg-mist font-body">
      <header className="border-b border-line bg-white/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-600 text-mist">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 21s-7.5-4.6-10-9.2C.5 8.1 2.4 4 6.3 4c2 0 3.6 1.1 4.5 2.6C11.7 5.1 13.3 4 15.3 4c3.9 0 5.8 4.1 4.3 7.8-2.5 4.6-10 9.2-10 9.2Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <p className="font-display text-lg leading-none text-ink">
                MindPulse
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Student Wellbeing Model
              </p>
            </div>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 font-mono text-[11px] text-muted sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-sage-600" />
            API · 127.0.0.1:2200
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-9 max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-sage-600">
            Predictive dashboard
          </p>
          <h1 className="mt-1 font-display text-3xl text-ink sm:text-4xl">
            How is a student's social media life shaping their mind?
          </h1>
          <p className="mt-3 font-body text-sm text-muted sm:text-base">
            Enter a student's habits below — screen time, sleep, study load and
            stress — and the trained model will estimate a mental health score.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
            <div className="flex flex-col gap-6">
              <SectionCard eyebrow="01 · Profile" title="Who's this about?">
                <NumberInput
                  label="Age"
                  name="age"
                  value={form.age}
                  onChange={handleChange}
                  error={errors.age}
                  min={10}
                  max={100}
                  step={1}
                  unit="years"
                />
                <SelectInput
                  label="Gender"
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  error={errors.gender}
                  options={GENDER_OPTIONS}
                />
                <TextInput
                  label="Country"
                  name="country"
                  value={form.country}
                  onChange={handleChange}
                  error={errors.country}
                  placeholder="e.g. India"
                  list="country-list"
                  hint="Type any country — common ones are suggested."
                />
                <datalist id="country-list">
                  {countryList.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <SelectInput
                  label="Academic level"
                  name="academic_level"
                  value={form.academic_level}
                  onChange={handleChange}
                  error={errors.academic_level}
                  options={ACADEMIC_LEVEL_OPTIONS}
                />
              </SectionCard>

              <SectionCard
                eyebrow="02 · Platform"
                title="Social media behaviour"
              >
                <SelectInput
                  label="Most used platform"
                  name="most_used_platform"
                  value={form.most_used_platform}
                  onChange={handleChange}
                  error={errors.most_used_platform}
                  options={PLATFORM_OPTIONS}
                />
                <SelectInput
                  label="Primary purpose of use"
                  name="purpose_of_use"
                  value={form.purpose_of_use}
                  onChange={handleChange}
                  error={errors.purpose_of_use}
                  options={PURPOSE_OPTIONS}
                />
                <NumberInput
                  label="Average daily usage"
                  name="avg_daily_usage_hours"
                  value={form.avg_daily_usage_hours}
                  onChange={handleChange}
                  error={errors.avg_daily_usage_hours}
                  min={0}
                  max={24}
                  step={0.1}
                  unit="hours"
                />
                <NumberInput
                  label="Daily phone unlocks"
                  name="daily_unlocks"
                  value={form.daily_unlocks}
                  onChange={handleChange}
                  error={errors.daily_unlocks}
                  min={0}
                  max={300}
                  step={1}
                  unit="times"
                />
              </SectionCard>

              <SectionCard
                eyebrow="03 · Lifestyle"
                title="Study, movement and rest"
              >
                <NumberInput
                  label="Study hours per day"
                  name="study_hours"
                  value={form.study_hours}
                  onChange={handleChange}
                  error={errors.study_hours}
                  min={0}
                  max={24}
                  step={0.1}
                  unit="hours"
                />
                <NumberInput
                  label="Physical activity per day"
                  name="physical_activity_hours"
                  value={form.physical_activity_hours}
                  onChange={handleChange}
                  error={errors.physical_activity_hours}
                  min={0}
                  max={24}
                  step={0.1}
                  unit="hours"
                />
                <NumberInput
                  label="Sleep per night"
                  name="sleep_hours_per_night"
                  value={form.sleep_hours_per_night}
                  onChange={handleChange}
                  error={errors.sleep_hours_per_night}
                  min={0}
                  max={24}
                  step={0.1}
                  unit="hours"
                />
                <SelectInput
                  label="Stress level"
                  name="stress_Level"
                  value={form.stress_Level}
                  onChange={handleChange}
                  error={errors.stress_Level}
                  options={STRESS_OPTIONS}
                />
              </SectionCard>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className={cx(
                    "inline-flex items-center gap-2 rounded-lg bg-sage-600 px-5 py-3 font-body text-sm font-semibold text-white shadow-soft transition",
                    "hover:bg-sage-700 active:scale-[0.99]",
                    status === "loading" &&
                      "cursor-not-allowed opacity-70 hover:bg-sage-600",
                  )}
                >
                  {status === "loading" ? (
                    <>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Predicting…
                    </>
                  ) : (
                    <>Run prediction</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg border border-line bg-white px-5 py-3 font-body text-sm font-medium text-ink/70 transition hover:border-sage-600/40 hover:text-ink"
                >
                  Reset form
                </button>
              </div>
            </div>

            <div>
              <ResultPanel
                status={status}
                score={score}
                errorMessage={errorMessage}
              />
            </div>
          </div>
        </form>
      </main>

      <footer className="mx-auto max-w-6xl px-6 pb-10 pt-4">
        <p className="font-mono text-[11px] text-muted">
          MindPulse · built on the StudentData prediction model
        </p>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Mount                                                               */
/* ------------------------------------------------------------------ */

const container = document.getElementById("root");
createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
