"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useGame } from "@/components/game/GameProvider";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import { createCampaign } from "@/lib/game/campaign";
import { addDays, isIsoDate } from "@/lib/game/dates";
import { defaultInterviewDate, extractSkills, parseInterviewEmail } from "@/lib/game/skills";
import { INTERVIEW_TYPE_LABELS, INTERVIEW_TYPES, type InterviewType } from "@/lib/game/types";

const RESUME_LIMIT = 100_000;
const field = "mt-1 w-full rounded-md border border-crypt-border bg-void px-3 py-2 text-parchment";

export function SummonClient() {
  const { ready, today, start, campaign } = useGame();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [resume, setResume] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState("");
  const [invite, setInvite] = useState("");
  const [inviteNote, setInviteNote] = useState<string | null>(null);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [type, setType] = useState<InterviewType>("behavioral");
  const [date, setDate] = useState<string | null>(null);
  const [jd, setJd] = useState("");
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [summoning, setSummoning] = useState(false);

  const interviewDate = date ?? (ready ? defaultInterviewDate(today) : "");
  const dateOk = isIsoDate(interviewDate) && interviewDate >= today && interviewDate <= addDays(today, 365);
  const detailsOk = company.trim().length > 0 && role.trim().length > 0 && dateOk;

  function readResume(text: string) {
    const limited = text.slice(0, RESUME_LIMIT);
    setResume(limited);
    setSkills(extractSkills(limited));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setFileNote("Only .txt or .md files for now. For a PDF, copy the text and paste it below.");
      return;
    }
    if (file.size > RESUME_LIMIT) {
      setFileNote("That file is too large. Paste the relevant part instead.");
      return;
    }
    setFileNote(null);
    readResume(await file.text());
  }

  function readInvite() {
    const found = parseInterviewEmail(invite, today);
    const parts: string[] = [];
    if (found.company) { setCompany(found.company); parts.push("company"); }
    if (found.date) { setDate(found.date); parts.push("date"); }
    if (found.type) { setType(found.type); parts.push("interview type"); }
    setInviteNote(parts.length > 0 ? `Found: ${parts.join(", ")}. Check them below.` : "Nothing recognised. Fill the details in by hand.");
  }

  function addSkill() {
    const value = newSkill.trim();
    if (value && !skills.some((s) => s.toLowerCase() === value.toLowerCase())) setSkills([...skills, value]);
    setNewSkill("");
  }

  function summon() {
    setSummoning(true);
    const delay = reduceMotion ? 0 : 1400;
    setTimeout(() => {
      start(
        createCampaign({
          id: crypto.randomUUID(),
          company, role, type, interviewDate, today,
          jdText: jd.slice(0, 20_000),
          skills,
        }),
      );
      router.push("/campaign");
    }, delay);
  }

  if (!ready) {
    return <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-16"><p role="status" className="text-parchment-dim">Lighting the candles...</p></main>;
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

      {step === 0 ? (
        <GrimoirePanel title="The wardrobe" className="mt-6">
          <p className="text-parchment">Show the Archivist your resume. It stays on this device and is only used to find your skills. Skip this step if you prefer.</p>
          <label htmlFor="resume-file" className="mt-4 block font-display text-sm text-parchment-dim">Upload a .txt or .md file</label>
          <input id="resume-file" type="file" accept=".txt,.md,text/plain,text/markdown" onChange={(e) => onFile(e.target.files?.[0])} className="mt-1 text-sm text-parchment" />
          {fileNote ? <p className="mt-2 text-sm text-blood" role="status">{fileNote}</p> : null}
          <label htmlFor="resume-text" className="mt-4 block font-display text-sm text-parchment-dim">Or paste the text</label>
          <textarea id="resume-text" rows={8} value={resume} onChange={(e) => readResume(e.target.value)} className={field} />
          <h3 className="mt-4 font-display text-base text-candle">Stitched skill badges</h3>
          {skills.length === 0 ? <p className="mt-1 text-sm text-parchment-dim">No skills found yet.</p> : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {skills.map((s) => (
                <li key={s} className="flex items-center gap-2 rounded-full border border-rune px-3 py-1 text-sm text-rune">
                  {s}
                  <button type="button" aria-label={`Remove ${s}`} onClick={() => setSkills(skills.filter((x) => x !== s))} className="text-parchment-dim hover:text-blood">x</button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex gap-2">
            <label htmlFor="new-skill" className="sr-only">Add a skill</label>
            <input id="new-skill" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} placeholder="Add a skill" className={`${field} mt-0`} />
            <RuneButton variant="ghost" onClick={addSkill}>Add</RuneButton>
          </div>
          <RuneButton className="mt-6" onClick={() => setStep(1)}>Next: the interview</RuneButton>
        </GrimoirePanel>
      ) : null}

      {step === 1 ? (
        <GrimoirePanel title="The interview" className="mt-6">
          <label htmlFor="invite" className="block font-display text-sm text-parchment-dim">Paste the invite email (optional)</label>
          <textarea id="invite" rows={4} value={invite} onChange={(e) => setInvite(e.target.value)} className={field} />
          <RuneButton variant="ghost" className="mt-2" onClick={readInvite} disabled={invite.trim().length === 0}>Read the invite</RuneButton>
          {inviteNote ? <p className="mt-2 text-sm text-ghost" role="status">{inviteNote}</p> : null}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="company" className="font-display text-sm text-parchment-dim">Company (the boss door)</label>
              <input id="company" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={80} className={field} />
            </div>
            <div>
              <label htmlFor="role" className="font-display text-sm text-parchment-dim">Role (your costume)</label>
              <input id="role" value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} className={field} />
            </div>
            <div>
              <label htmlFor="type" className="font-display text-sm text-parchment-dim">Interview type</label>
              <select id="type" value={type} onChange={(e) => setType(e.target.value as InterviewType)} className={field}>
                {INTERVIEW_TYPES.map((t) => <option key={t} value={t}>{INTERVIEW_TYPE_LABELS[t]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="date" className="font-display text-sm text-parchment-dim">Interview date</label>
              <input id="date" type="date" value={interviewDate} min={today} onChange={(e) => setDate(e.target.value)} className={field} aria-invalid={!dateOk} aria-describedby={dateOk ? undefined : "date-error"} />
              {dateOk ? null : <p id="date-error" className="mt-1 text-sm text-blood">Pick a date from today up to a year ahead.</p>}
            </div>
          </div>
          <label htmlFor="jd" className="mt-4 block font-display text-sm text-parchment-dim">Job description (paste, optional)</label>
          <textarea id="jd" rows={6} value={jd} onChange={(e) => setJd(e.target.value)} className={field} />
          <p className="mt-1 text-xs text-parchment-dim">Words in the job description decide which rooms come first.</p>
          <div className="mt-6 flex gap-3">
            <RuneButton variant="ghost" onClick={() => setStep(0)}>Back</RuneButton>
            <RuneButton onClick={() => setStep(2)} disabled={!detailsOk}>Next: review</RuneButton>
          </div>
          {detailsOk ? null : <p className="mt-2 text-sm text-parchment-dim">Company, role and a valid date are required.</p>}
        </GrimoirePanel>
      ) : null}

      {step === 2 ? (
        <GrimoirePanel title="Summon the gate" className="mt-6">
          {summoning ? (
            <div className="flex flex-col items-center py-8" role="status">
              <motion.div
                aria-hidden="true"
                className="h-24 w-24 rounded-full border-2 border-rune"
                animate={reduceMotion ? undefined : { rotate: 360, scale: [1, 1.15, 1] }}
                transition={{ duration: 1.4, ease: "easeInOut" }}
              />
              <p className="mt-4 text-candle">The gate to {company} rises from the fog...</p>
            </div>
          ) : (
            <>
              <dl className="grid gap-2 text-parchment">
                <div><dt className="inline text-parchment-dim">Costume: </dt><dd className="inline">{role}</dd></div>
                <div><dt className="inline text-parchment-dim">Boss door: </dt><dd className="inline">{company}</dd></div>
                <div><dt className="inline text-parchment-dim">Fight: </dt><dd className="inline">{INTERVIEW_TYPE_LABELS[type]}</dd></div>
                <div><dt className="inline text-parchment-dim">Date: </dt><dd className="inline">{interviewDate}</dd></div>
                <div><dt className="inline text-parchment-dim">Skills: </dt><dd className="inline">{skills.length > 0 ? skills.join(", ") : "none listed"}</dd></div>
              </dl>
              <div className="mt-6 flex gap-3">
                <RuneButton variant="ghost" onClick={() => setStep(1)}>Back</RuneButton>
                <RuneButton onClick={summon}>Summon the gate</RuneButton>
              </div>
            </>
          )}
        </GrimoirePanel>
      ) : null}
    </main>
  );
}
