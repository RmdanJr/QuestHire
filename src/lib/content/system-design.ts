import type { TopicDef } from "@/lib/game/types";
import { mc, scroll } from "./helpers";

export const systemDesignTopics: TopicDef[] = [
  {
    id: "sd-requirements",
    type: "system-design",
    kind: "quiz",
    name: "Requirements and Estimates",
    blurb: "Clarify scope and do back-of-the-envelope math.",
    keywords: ["design", "architecture", "scale", "distributed", "throughput", "latency"],
    lore: [
      scroll(1, "Ask first", "Split requirements into functional (what it does) and non-functional (scale, latency, availability) before drawing anything."),
      scroll(2, "Estimate", "Daily users times actions gives requests per day. Divide by about 100,000 seconds a day for average requests per second, then multiply by 2 to 3 for peak."),
      scroll(3, "State assumptions", "Write numbers on the board, round hard, and say which ones you would validate."),
    ],
    questions: [
      mc("sr-1", 1, "What should you do first in a system design interview?", "Clarify requirements and scope", ["Draw the database", "Pick a cloud vendor", "Write code"], "Scope drives every design choice."),
      mc("sr-2", 1, "Which is a non-functional requirement?", "The service should respond within 200 ms", ["Users can post photos", "Users can log in", "Users can follow others"], "Latency is a quality attribute."),
      mc("sr-3", 2, "10 million requests per day is about how many per second on average?", "About 100", ["About 10", "About 10,000", "About 1 million"], "10,000,000 / ~86,400 is roughly 115 per second."),
      mc("sr-4", 2, "Why estimate peak load?", "Capacity must handle spikes, not just the average", ["Interviewers like numbers", "To reduce cost to zero", "To skip design"], "Peak is often 2 to 3 times average."),
      mc("sr-5", 3, "A service stores 1 KB per record and gets 1 million new records a day. Storage per year?", "About 365 GB", ["About 365 MB", "About 36 TB", "About 3 GB"], "1 KB x 1M = 1 GB a day; x 365 is about 365 GB."),
      mc("sr-6", 3, "The interviewer gives vague scope. Best response?", "Propose assumptions, confirm them, and move on", ["Wait for details", "Refuse to proceed", "Design everything"], "Show initiative with explicit assumptions."),
    ],
  },
  {
    id: "sd-storage",
    type: "system-design",
    kind: "quiz",
    name: "Data and Storage",
    blurb: "Pick stores, caches and partitioning schemes.",
    keywords: ["database", "sql", "nosql", "cache", "redis", "postgres", "storage", "sharding", "replication"],
    lore: [
      scroll(1, "SQL or NoSQL", "SQL fits relational data and transactions. NoSQL fits huge scale with simple access patterns."),
      scroll(2, "Cache", "Cache read-heavy hot data. Pick a policy such as cache-aside and say how entries expire."),
      scroll(3, "Partition", "Shard by a key with even spread. Mention hot keys and replication for availability."),
    ],
    questions: [
      mc("ss-1", 1, "A cache is most useful for:", "Read-heavy, frequently reused data", ["Rarely read data", "Write-only logs", "One-time uploads"], "Caching pays when reads repeat."),
      mc("ss-2", 1, "Which store suits strict transactions between accounts?", "A relational database", ["A plain in-memory cache", "A CDN", "A message queue"], "ACID transactions come from relational stores."),
      mc("ss-3", 2, "What is 'cache-aside'?", "App checks the cache, reads the database on a miss and fills the cache", ["Cache writes to DB on its own", "DB pushes to cache always", "Cache never expires"], "The application manages the cache loading."),
      mc("ss-4", 2, "Replication primarily improves:", "Availability and read capacity", ["Write ordering", "Disk size", "Encryption"], "Replicas serve reads and survive failures."),
      mc("ss-5", 3, "What is a 'hot key' problem in sharding?", "One shard gets disproportionate traffic", ["Keys are too long", "Keys are secret", "Keys expire"], "Uneven distribution overloads a shard."),
      mc("ss-6", 3, "Eventual consistency means:", "Replicas converge over time and reads may be stale", ["Writes are rejected", "All reads are instantly fresh", "Data is lost"], "A trade-off for availability and latency."),
    ],
  },
  {
    id: "sd-studio",
    type: "system-design",
    kind: "design",
    name: "The Design Studio",
    blurb: "Design a real system in stages and defend it.",
    keywords: ["microservice", "queue", "kafka", "load balanc", "api", "reliab", "availability"],
    lore: [
      scroll(1, "Stages", "Requirements, estimates, components, data model, then scale and trade-offs. Finish each stage before the next."),
      scroll(2, "Name the trade-off", "For each choice say what you gain and what you pay."),
      scroll(3, "Failure modes", "End with what breaks first and how you would detect and recover."),
    ],
    questions: [
      mc("sdz-1", 1, "In what order do you usually design?", "Requirements, estimates, components, data, scale", ["Scale first", "Database first", "UI first"], "Each stage builds on the last."),
      mc("sdz-2", 2, "A load balancer mainly provides:", "Spreading traffic and removing single points of failure", ["Data storage", "User auth", "Code review"], "Distributing requests across servers."),
      mc("sdz-3", 2, "A message queue helps by:", "Decoupling producers from slow consumers", ["Making calls faster", "Removing the database", "Encrypting data"], "Absorbs bursts and decouples services."),
      mc("sdz-4", 3, "Best way to end a design answer?", "Review bottlenecks and failure modes", ["Stop abruptly", "Redraw from scratch", "Ask for the answer"], "Self-critique shows seniority."),
    ],
  },
];
