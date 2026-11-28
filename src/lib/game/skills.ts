import { addDays, isIsoDate } from "./dates";
import { INTERVIEW_TYPES, type InterviewType } from "./types";

const SKILL_WORDS = [
  "javascript", "typescript", "python", "java", "go", "rust", "c++", "c#", "sql", "react", "next.js", "node.js",
  "aws", "docker", "kubernetes", "terraform", "postgres", "mongodb", "redis", "kafka", "graphql", "rest",
  "microservices", "ci/cd", "git", "linux", "testing", "agile", "leadership", "mentoring", "machine learning",
  "data structures", "algorithms", "system design", "communication",
] as const;

const SKILL_LABELS: Record<string, string> = {
  javascript: "JavaScript", typescript: "TypeScript", python: "Python", java: "Java", go: "Go", rust: "Rust",
  "c++": "C++", "c#": "C#", sql: "SQL", react: "React", "next.js": "Next.js", "node.js": "Node.js", aws: "AWS",
  docker: "Docker", kubernetes: "Kubernetes", terraform: "Terraform", postgres: "Postgres", mongodb: "MongoDB",
  redis: "Redis", kafka: "Kafka", graphql: "GraphQL", rest: "REST", microservices: "Microservices", "ci/cd": "CI/CD",
  git: "Git", linux: "Linux", testing: "Testing", agile: "Agile", leadership: "Leadership", mentoring: "Mentoring",
  "machine learning": "Machine learning", "data structures": "Data structures", algorithms: "Algorithms",
  "system design": "System design", communication: "Communication",
};

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\/]/g, String.raw`\$&`);
}

/** Skills found in free text, as display labels. Whole-word matches only ("go" must not match "good"). */
export function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  const found = SKILL_WORDS.filter((word) => {
    const pattern = new RegExp(String.raw`(?<![a-z0-9+#])${escapeRegExp(word)}(?![a-z0-9+#])`);
    return pattern.test(lower);
  });
  return found.map((w) => SKILL_LABELS[w]);
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
];

export type EmailDetails = {
  company: string | null;
  date: string | null;
  type: InterviewType | null;
};

function findDate(text: string, today: string): string | null {
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text);
  if (iso && isIsoDate(iso[1])) return iso[1];
  const named = new RegExp(String.raw`\b(${MONTHS.map((m) => m.slice(0, 3)).join("|")})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?`, "i").exec(text);
  if (!named) return null;
  const month = MONTHS.findIndex((m) => m.startsWith(named[1].toLowerCase()));
  const day = Number(named[2]);
  let year = named[3] ? Number(named[3]) : Number(today.slice(0, 4));
  let candidate = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (!isIsoDate(candidate)) return null;
  if (!named[3] && candidate < today) {
    year += 1;
    candidate = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return isIsoDate(candidate) ? candidate : null;
}

function findType(text: string): InterviewType | null {
  const lower = text.toLowerCase();
  if (/system design|architecture/.test(lower)) return "system-design";
  if (/live coding|pair programming|pair-programming/.test(lower)) return "live-coding";
  if (/algorithm|data structure|leetcode|coding challenge/.test(lower)) return "algorithmic";
  if (/behaviou?ral|culture fit|leadership principles/.test(lower)) return "behavioral";
  if (/recruiter|hr |screen|introductory|intro call/.test(lower)) return "screen";
  return null;
}

/** Best-effort details from an interview invite. Anything not found is null. */
export function parseInterviewEmail(text: string, today: string): EmailDetails {
  const company = /\b(?:at|with|from|join)\s+([A-Z][\w&.-]*(?:\s+[A-Z][\w&.-]*){0,2})/.exec(text);
  return { company: company ? company[1].trim() : null, date: findDate(text, today), type: findType(text) };
}

export function defaultInterviewDate(today: string): string {
  return addDays(today, 6);
}

export function isInterviewType(value: string): value is InterviewType {
  return (INTERVIEW_TYPES as readonly string[]).includes(value);
}
