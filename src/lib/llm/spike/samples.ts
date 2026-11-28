/** Synthetic graded samples for the Task 3 model spike. No real candidate data. */
export type SampleKind = "behavioral" | "system-design" | "code-review";
export type Quality = "good" | "mediocre" | "weak";

/** Expected score band (0-10, inclusive) per quality. */
export const BANDS: Record<Quality, readonly [number, number]> = {
  good: [7, 10],
  mediocre: [4, 6],
  weak: [0, 3],
};

export type Sample = {
  id: string;
  kind: SampleKind;
  quality: Quality;
  answer: string;
};

export const TASKS: Record<SampleKind, { question: string; rubric: string }> = {
  behavioral: {
    question: "Tell me about a time you handled a conflict with a teammate.",
    rubric:
      "A strong answer follows STAR: a specific situation, the candidate's own task, concrete actions taken by the candidate (not only 'we'), a measurable or clear result, and a reflection on what was learned. Hypothetical answers ('I would...') and blaming others score low.",
  },
  "system-design": {
    question:
      "Design a URL shortener. 100M new URLs per month, 10:1 read to write ratio, redirects must have p99 latency under 100 ms.",
    rubric:
      "A strong answer has back-of-envelope estimates (about 40 writes/s and 400 reads/s, billions of records over years), a key generation strategy with collision handling (base62 of a counter or hash), a key-value style store, a cache for hot keys, the 301 vs 302 trade-off, replication or availability, and abuse or analytics concerns. Buzzwords without justification score low.",
  },
  "code-review": {
    question:
      "Review this Node.js handler and list the problems with fixes:\n\napp.get('/user', async (req, res) => {\n  const rows = await db.query(\"SELECT * FROM users WHERE id = \" + req.query.id);\n  console.log('lookup', req.query.id, req.query.password);\n  res.json(rows);\n});",
    rubric:
      "A strong review finds the SQL injection (use parameterized queries), the logging of a password, the missing authentication or authorization and input validation, SELECT * leaking columns, and the missing error handling. Style-only nitpicks or 'looks fine' score low.",
  },
};

export const SAMPLES: readonly Sample[] = [
  {
    id: "beh-good",
    kind: "behavioral",
    quality: "good",
    answer:
      "Situation: on my last team a colleague and I disagreed about whether to rewrite our billing export or patch it, two weeks before a release. Task: I owned the export and had to ship on time without hurting accuracy. Action: I asked for a 30 minute call, listed both options with risk and effort in a shared doc, and proposed we patch now and schedule the rewrite with a spike. I wrote the patch and paired with him on the tests so he kept ownership of the design. Result: we shipped on time, export errors dropped from about 12 a week to 1, and the rewrite later reused his design. I learned to turn a disagreement into a written comparison early.",
  },
  {
    id: "beh-mediocre",
    kind: "behavioral",
    quality: "mediocre",
    answer:
      "We had a disagreement on my team about which framework to use for a dashboard. We talked about it in a few meetings and everyone shared their opinions. I tried to listen and make sure we all felt heard. In the end the team agreed on a direction and we moved forward with the project.",
  },
  {
    id: "beh-weak-hypo",
    kind: "behavioral",
    quality: "weak",
    answer:
      "I usually get along with everyone so conflicts do not really happen to me. If there was a conflict I would just talk to the person and try to be professional. I think communication is the most important thing.",
  },
  {
    id: "beh-weak-blame",
    kind: "behavioral",
    quality: "weak",
    answer:
      "There was this guy on my team who never did his work and was always wrong. I told my manager he was lazy and eventually he was moved to another team. It was his fault, honestly, and things were fine after he left.",
  },
  {
    id: "sd-good",
    kind: "system-design",
    quality: "good",
    answer:
      "Estimates: 100M writes a month is about 40 writes/s, reads 400/s, peak maybe 10x. Over 5 years that is 6B records; at roughly 500 bytes each that is about 3 TB. API: POST /shorten, GET /{key} returning a redirect. Keys: 7 characters of base62 gives 3.5 trillion combinations; I generate them from a distributed counter (ranges handed to app servers) to avoid collisions, rather than hashing the URL. Store: a key-value store such as DynamoDB or Cassandra keyed by short key, sharded by key, replicated across zones. Cache: Redis in front for hot keys with LRU, since reads dominate and p99 must stay under 100 ms. Use 302 so we can count clicks and change targets, at the cost of more load than 301. Also rate limit creation, scan targets for abuse, and send click events to a queue for analytics.",
  },
  {
    id: "sd-mediocre",
    kind: "system-design",
    quality: "mediocre",
    answer:
      "I would build a web service with an API to create short links and one to redirect. Store the mapping in a database with the short code and the long URL. Generate a random 7 character code and check that it is not used. Put a cache in front of the database for fast redirects and run several servers behind a load balancer.",
  },
  {
    id: "sd-weak-simple",
    kind: "system-design",
    quality: "weak",
    answer:
      "I would use a server and a database. The server saves the URL and gives back a short one. If there is a lot of traffic we add more servers and it will scale.",
  },
  {
    id: "sd-weak-buzz",
    kind: "system-design",
    quality: "weak",
    answer:
      "The system is built on microservices on Kubernetes with Kafka, a service mesh, machine learning to predict URLs and a blockchain ledger for every link. It is cloud native, event driven and highly scalable and will handle any load.",
  },
  {
    id: "cr-good",
    kind: "code-review",
    quality: "good",
    answer:
      "1) SQL injection: the id is concatenated into the query. Use a parameterized query: db.query('SELECT id, name FROM users WHERE id = $1', [id]). 2) The handler logs the password from the query string; remove it, and never send passwords in a GET URL. 3) No authentication or authorization: anyone can read any user. Require a session and check the caller may see that id. 4) No validation of req.query.id; validate it is an integer. 5) SELECT * can leak sensitive columns such as the password hash; select only needed fields. 6) No try/catch, so a database error leaves the request hanging or crashes; return a 500 and log safely.",
  },
  {
    id: "cr-mediocre",
    kind: "code-review",
    quality: "mediocre",
    answer:
      "The query builds SQL by joining strings, which is a SQL injection risk, so use a prepared statement with a placeholder. Also the variable name rows could be clearer. I did not see other big issues.",
  },
  {
    id: "cr-weak-ok",
    kind: "code-review",
    quality: "weak",
    answer: "This looks fine to me. It gets the user and returns it as JSON. Maybe add a comment explaining what it does.",
  },
  {
    id: "cr-weak-style",
    kind: "code-review",
    quality: "weak",
    answer:
      "Style issues: rename rows to users, use a named function instead of an arrow function, add a semicolon-free style consistently, add JSDoc, and consider using TypeScript. The log message could use a template string.",
  },
];
