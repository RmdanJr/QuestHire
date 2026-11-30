"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState, type Dispatch, type SetStateAction } from "react";
import { useGame } from "@/components/game/GameProvider";
import { useVisitKey } from "@/components/game/useVisitKey";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import { availableTopics, createCampaign, orderedTopics, type CampaignInput } from "@/lib/game/campaign";
import { addDays, isIsoDate } from "@/lib/game/dates";
import { DAILY_MINUTE_OPTIONS, DEFAULT_MINUTES_PER_DAY, practiceDays } from "@/lib/game/scheduler";
import { defaultInterviewDate, extractSkills, parseInterviewEmail } from "@/lib/game/skills";
import { INTERVIEW_TYPE_LABELS, INTERVIEW_TYPES, type Campaign, type InterviewType } from "@/lib/game/types";
import { ACCEPT, MAX_TEXT_CHARS, readResumeFile } from "@/lib/resume/read-file";

const field = "mt-1 w-full rounded-md border border-crypt-border bg-void px-3 py-2 text-parchment";
const label = "font-display text-sm text-parchment-dim";

type Form = {
  resume: string;
  skills: string[];
  invite: string;
  company: string;
  role: string;
  type: InterviewType;
  /** null until the player picks a date, then the default (six days ahead) applies. */
  date: string | null;
  jd: string;
  /** Daily practice time in minutes; the plan fits the rooms into the days left at this pace. */
  minutesPerDay: number;
};

type FormProps = { form: Form; setForm: Dispatch<SetStateAction<Form>> };

const emptyForm: Form = {
  resume: "", skills: [], invite: "", company: "", role: "", type: "behavioral", date: null, jd: "", minutesPerDay: DEFAULT_MINUTES_PER_DAY,
};

function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} minutes`;
  const hours = minutes / 60;
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

function count(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function WardrobeStep({ form, setForm, onNext }: Readonly<FormProps & { onNext: () => void }>) {
  const [newSkill, setNewSkill] = useState("");
  const [fileNote, setFileNote] = useState<{ text: string; error: boolean } | null>(null);
  const [reading, setReading] = useState(false);

  function readResume(text: string) {
    const limited = text.slice(0, MAX_TEXT_CHARS);
    setForm((f) => ({ ...f, resume: limited, skills: extractSkills(limited) }));
  }

  async function onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setReading(true);
    setFileNote({ text: `Reading ${file.name}...`, error: false });
    const result = await readResumeFile(file);
    setReading(false);
    if (result.ok) {
      readResume(result.text);
      setFileNote({ text: `Read ${file.name}. Check the text and the skill badges below.`, error: false });
    } else {
      setFileNote({ text: result.error, error: true });
    }
    // Clear the input so picking the same file again triggers another read.
    input.value = "";
  }

  function addSkill() {
    const value = newSkill.trim();
    const exists = form.skills.some((s) => s.toLowerCase() === value.toLowerCase());
    if (value && !exists) setForm((f) => ({ ...f, skills: [...f.skills, value] }));
    setNewSkill("");
  }

  return (
    <GrimoirePanel title="The wardrobe" className="mt-6">
      <p className="text-parchment">Show the Archivist your resume. It stays on this device and is only used to find your skills. Skip this step if you prefer.</p>
      <div className="mt-4">
        {/* The native input stays in the tab order (visually hidden); the label is the visible button. */}
        <input
          id="resume-file"
          type="file"
          accept={ACCEPT}
          disabled={reading}
          aria-describedby="resume-file-note"
          onChange={(e) => onFile(e.currentTarget)}
          className="peer sr-only"
        />
        <label
          htmlFor="resume-file"
          className={[
            "inline-flex items-center gap-2 rounded-md bg-candle px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-wider text-void transition-colors hover:bg-ember",
            "peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-candle",
            reading ? "pointer-events-none opacity-60" : "",
          ].join(" ")}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
          </svg>
          {reading ? "Reading your resume..." : "Upload your resume"}
        </label>
        <p id="resume-file-note" className="mt-2 text-xs text-parchment-dim">PDF, DOCX, TXT or MD, up to 5 MB. Read on this device and never uploaded.</p>
      </div>
      {fileNote ? <output className={`mt-2 block text-sm ${fileNote.error ? "text-blood" : "text-ghost"}`}>{fileNote.text}</output> : null}
      <label htmlFor="resume-text" className={`mt-4 block ${label}`}>Or paste the text</label>
      <textarea id="resume-text" rows={8} value={form.resume} onChange={(e) => readResume(e.target.value)} className={field} />
      <h3 className="mt-4 font-display text-base text-candle">Stitched skill badges</h3>
      {form.skills.length === 0 ? <p className="mt-1 text-sm text-parchment-dim">No skills found yet.</p> : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {form.skills.map((s) => (
            <li key={s} className="flex items-center gap-2 rounded-full border border-rune px-3 py-1 text-sm text-rune">
              {s}
              <button type="button" aria-label={`Remove ${s}`} onClick={() => setForm((f) => ({ ...f, skills: f.skills.filter((x) => x !== s) }))} className="text-parchment-dim hover:text-blood">x</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex gap-2">
        <label htmlFor="new-skill" className="sr-only">Add a skill</label>
        <input id="new-skill" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} placeholder="Add a skill" className={`${field} mt-0`} />
        <RuneButton variant="ghost" onClick={addSkill}>Add</RuneButton>
      </div>
      <RuneButton className="mt-6" onClick={onNext}>Next: the interview</RuneButton>
    </GrimoirePanel>
  );
}

function InterviewStep({ form, setForm, today, interviewDate, valid, onBack, onNext }: Readonly<FormProps & {
  today: string; interviewDate: string; valid: { date: boolean; all: boolean }; onBack: () => void; onNext: () => void;
}>) {
  const [note, setNote] = useState<string | null>(null);

  function readInvite() {
    const found = parseInterviewEmail(form.invite, today);
    const parts = [found.company && "company", found.date && "date", found.type && "interview type"].filter(Boolean);
    setForm((f) => ({ ...f, company: found.company ?? f.company, date: found.date ?? f.date, type: found.type ?? f.type }));
    setNote(parts.length > 0 ? `Found: ${parts.join(", ")}. Check them below.` : "Nothing recognised. Fill the details in by hand.");
  }

  return (
    <GrimoirePanel title="The interview" className="mt-6">
      <label htmlFor="invite" className={`block ${label}`}>Paste the invite email (optional)</label>
      <textarea id="invite" rows={4} value={form.invite} onChange={(e) => setForm((f) => ({ ...f, invite: e.target.value }))} className={field} />
      <RuneButton variant="ghost" className="mt-2" onClick={readInvite} disabled={form.invite.trim().length === 0}>Read the invite</RuneButton>
      {note ? <output className="mt-2 block text-sm text-ghost">{note}</output> : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="company" className={label}>Company (the boss door)</label>
          <input id="company" value={form.company} onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))} maxLength={80} className={field} />
        </div>
        <div>
          <label htmlFor="role" className={label}>Role (your costume)</label>
          <input id="role" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} maxLength={80} className={field} />
        </div>
        <div>
          <label htmlFor="type" className={label}>Interview type</label>
          <select id="type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as InterviewType }))} className={field}>
            {INTERVIEW_TYPES.map((t) => <option key={t} value={t}>{INTERVIEW_TYPE_LABELS[t]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="date" className={label}>Interview date</label>
          <input id="date" type="date" value={interviewDate} min={today} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className={field} aria-invalid={!valid.date} aria-describedby={valid.date ? undefined : "date-error"} />
          {valid.date ? null : <p id="date-error" className="mt-1 text-sm text-blood">Pick a date from today up to a year ahead.</p>}
        </div>
        <div>
          <label htmlFor="daily-time" className={label}>Daily practice time</label>
          <select id="daily-time" value={form.minutesPerDay} onChange={(e) => setForm((f) => ({ ...f, minutesPerDay: Number(e.target.value) }))} className={field} aria-describedby="daily-time-note">
            {DAILY_MINUTE_OPTIONS.map((m) => <option key={m} value={m}>{minutesLabel(m)}</option>)}
          </select>
          <p id="daily-time-note" className="mt-1 text-xs text-parchment-dim">The plan holds the rooms that fit the days left at this pace.</p>
        </div>
      </div>
      <label htmlFor="jd" className={`mt-4 block ${label}`}>Job description (paste, optional)</label>
      <textarea id="jd" rows={6} value={form.jd} onChange={(e) => setForm((f) => ({ ...f, jd: e.target.value }))} className={field} />
      <p className="mt-1 text-xs text-parchment-dim">Words in the job description decide which rooms come first.</p>
      <div className="mt-6 flex gap-3">
        <RuneButton variant="ghost" onClick={onBack}>Back</RuneButton>
        <RuneButton onClick={onNext} disabled={!valid.all}>Next: review</RuneButton>
      </div>
      {valid.all ? null : <p className="mt-2 text-sm text-parchment-dim">Company, role and a valid date are required.</p>}
    </GrimoirePanel>
  );
}

/** What the plan will hold, so the player sees what the daily time buys before summoning. */
function PlanPreview({ draft, days }: Readonly<{ draft: Campaign; days: number }>) {
  const planned = orderedTopics(draft).length;
  const extra = availableTopics(draft).length;
  return (
    <p className="mt-4 text-parchment">
      The Archivist fits {count(planned, "room")} into {count(days, "day")} at {minutesLabel(draft.minutesPerDay)} a day.
      {extra > 0 ? ` Extra practice outside the plan: ${count(extra, "room")}.` : null}
    </p>
  );
}

function ReviewStep({ form, interviewDate, draft, days, summoning, onBack, onSummon }: Readonly<{
  form: Form; interviewDate: string; draft: Campaign; days: number; summoning: boolean; onBack: () => void; onSummon: () => void;
}>) {
  const reduceMotion = useReducedMotion();
  const rows: [string, string][] = [
    ["Costume", form.role],
    ["Boss door", form.company],
    ["Fight", INTERVIEW_TYPE_LABELS[form.type]],
    ["Date", interviewDate],
    ["Daily practice", minutesLabel(form.minutesPerDay)],
    ["Skills", form.skills.length > 0 ? form.skills.join(", ") : "none listed"],
  ];
  if (summoning) {
    return (
      <GrimoirePanel title="Summon the gate" className="mt-6">
        <output className="flex flex-col items-center py-8">
          <motion.span
            aria-hidden="true"
            className="block h-24 w-24 rounded-full border-2 border-rune"
            animate={reduceMotion ? undefined : { rotate: 360, scale: [1, 1.15, 1] }}
            transition={{ duration: 1.4, ease: "easeInOut" }}
          />
          <span className="mt-4 text-candle">The gate to {form.company} rises from the fog...</span>
        </output>
      </GrimoirePanel>
    );
  }
  return (
    <GrimoirePanel title="Summon the gate" className="mt-6">
      <dl className="grid gap-2 text-parchment">
        {rows.map(([name, value]) => (
          <div key={name}><dt className="inline text-parchment-dim">{name}: </dt><dd className="inline">{value}</dd></div>
        ))}
      </dl>
      <PlanPreview draft={draft} days={days} />
      <div className="mt-6 flex gap-3">
        <RuneButton variant="ghost" onClick={onBack}>Back</RuneButton>
        <RuneButton onClick={onSummon}>Summon the gate</RuneButton>
      </div>
    </GrimoirePanel>
  );
}

export function SummonClient() {
  // Fresh on every visit, so a finished summoning never shows its spinner again.
  const visit = useVisitKey();
  return <SummonWizard key={visit} />;
}

function SummonWizard() {
  const { ready, today, start, campaign } = useGame();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(emptyForm);
  const [summoning, setSummoning] = useState(false);

  if (!ready) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <output className="block text-parchment-dim">Lighting the candles...</output>
      </main>
    );
  }

  const interviewDate = form.date ?? defaultInterviewDate(today);
  const dateOk = isIsoDate(interviewDate) && interviewDate >= today && interviewDate <= addDays(today, 365);
  const valid = { date: dateOk, all: form.company.trim().length > 0 && form.role.trim().length > 0 && dateOk };
  const input: Omit<CampaignInput, "id"> = {
    company: form.company,
    role: form.role,
    type: form.type,
    interviewDate,
    today,
    jdText: form.jd.slice(0, 20_000),
    skills: form.skills,
    minutesPerDay: form.minutesPerDay,
  };

  function summon() {
    setSummoning(true);
    setTimeout(() => {
      start(createCampaign({ id: crypto.randomUUID(), ...input }));
      router.push("/campaign");
    }, reduceMotion ? 0 : 1400);
  }

  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <h1 className="text-3xl font-bold text-candle">The summoning circle</h1>
      <p className="mt-2 text-parchment-dim">Step {step + 1} of 3. Everything you enter stays in this browser.</p>
      {campaign ? (
        <p className="mt-3 rounded-md border border-blood p-3 text-sm text-blood" role="note">
          You already have a quest for {campaign.company}. Summoning a new one replaces it.
        </p>
      ) : null}
      {step === 0 ? <WardrobeStep form={form} setForm={setForm} onNext={() => setStep(1)} /> : null}
      {step === 1 ? (
        <InterviewStep form={form} setForm={setForm} today={today} interviewDate={interviewDate} valid={valid} onBack={() => setStep(0)} onNext={() => setStep(2)} />
      ) : null}
      {step === 2 ? (
        <ReviewStep
          form={form}
          interviewDate={interviewDate}
          draft={createCampaign({ id: "draft", ...input })}
          days={practiceDays(today, interviewDate)}
          summoning={summoning}
          onBack={() => setStep(1)}
          onSummon={summon}
        />
      ) : null}
    </main>
  );
}
