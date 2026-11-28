export type KeyPoint = { label: string; any: readonly string[] };

export type DesignStage = {
  id: string;
  title: string;
  prompt: string;
  keyPoints: readonly KeyPoint[];
};

export type DesignProblem = {
  id: string;
  title: string;
  scenario: string;
  stages: readonly DesignStage[];
};

/**
 * Attribution shown wherever these problems appear. The problem ideas follow the
 * system-design-primer by Donne Martin (CC BY 4.0). The wording and rubrics here are
 * our own adaptation, not copied text.
 */
export const DESIGN_ATTRIBUTION = {
  text: "Problem ideas adapted from the System Design Primer by Donne Martin, licensed CC BY 4.0. Wording and rubrics are our own adaptation.",
  url: "https://github.com/donnemartin/system-design-primer",
  license: "CC BY 4.0",
} as const;

export const DESIGN_PROBLEMS: readonly DesignProblem[] = [
  {
    id: "paste-service",
    title: "A paste-sharing service",
    scenario:
      "Design a service where users paste text and get a short link to share. Links may expire.",
    stages: [
      {
        id: "requirements",
        title: "Requirements",
        prompt: "List the functional and non-functional requirements you would confirm.",
        keyPoints: [
          { label: "Create and read a paste", any: ["create", "write", "post", "upload", "read", "view", "fetch"] },
          { label: "Expiry", any: ["expir", "ttl", "delete"] },
          { label: "Read-heavy traffic", any: ["read-heavy", "read heavy", "more reads", "reads"] },
          { label: "Availability or latency target", any: ["availab", "latency", "uptime", "fast", "ms"] },
        ],
      },
      {
        id: "estimates",
        title: "Estimates",
        prompt: "Estimate requests per second and storage for a year. Show the numbers.",
        keyPoints: [
          { label: "Requests per second", any: ["per second", "qps", "rps", "/s"] },
          { label: "Storage size", any: ["gb", "tb", "storage", "bytes", "kb"] },
          { label: "Read to write ratio", any: ["ratio", "10:1", "100:1", "read to write", "reads per write"] },
        ],
      },
      {
        id: "components",
        title: "Components and data",
        prompt: "Describe the main components and where the data lives.",
        keyPoints: [
          { label: "Short id generation", any: ["hash", "base62", "base 62", "id generat", "random id", "counter"] },
          { label: "Object or blob storage for text", any: ["s3", "blob", "object store", "object storage"] },
          { label: "Metadata database", any: ["database", "sql", "nosql", "dynamo", "postgres", "table"] },
          { label: "Load balancer or API servers", any: ["load balanc", "api server", "web server", "gateway"] },
        ],
      },
      {
        id: "scale",
        title: "Scale and trade-offs",
        prompt: "How do you scale reads, and what trade-offs do you make?",
        keyPoints: [
          { label: "Cache hot pastes", any: ["cache", "redis", "memcache", "cdn"] },
          { label: "Replication or sharding", any: ["replica", "shard", "partition"] },
          { label: "Expiry cleanup job", any: ["cleanup", "clean up", "background", "cron", "lazy"] },
          { label: "Trade-off named", any: ["trade-off", "tradeoff", "trade off", "consisten", "cost"] },
        ],
      },
    ],
  },
  {
    id: "timeline",
    title: "A social timeline",
    scenario:
      "Design the home timeline of a social app: users post short messages and see posts from people they follow.",
    stages: [
      {
        id: "requirements",
        title: "Requirements",
        prompt: "What must the system do, and how fast must it be?",
        keyPoints: [
          { label: "Post and follow", any: ["post", "tweet", "follow"] },
          { label: "Timeline read", any: ["timeline", "feed", "home"] },
          { label: "Low read latency", any: ["latency", "fast", "ms", "real-time", "real time"] },
        ],
      },
      {
        id: "estimates",
        title: "Estimates",
        prompt: "Estimate daily active users, posts and timeline reads.",
        keyPoints: [
          { label: "User count", any: ["million", "users", "dau"] },
          { label: "Read to write skew", any: ["read-heavy", "ratio", "reads", "100:1"] },
          { label: "Per-second numbers", any: ["per second", "qps", "rps", "/s"] },
        ],
      },
      {
        id: "components",
        title: "Components and data",
        prompt: "Describe fan-out and storage.",
        keyPoints: [
          { label: "Fan-out on write", any: ["fan-out on write", "fanout on write", "push", "precompute", "pre-compute"] },
          { label: "Fan-out on read", any: ["fan-out on read", "fanout on read", "pull", "on read"] },
          { label: "Cache for timelines", any: ["cache", "redis"] },
          { label: "Graph or follow store", any: ["graph", "follow", "relationship", "table"] },
        ],
      },
      {
        id: "scale",
        title: "Scale and trade-offs",
        prompt: "How do you handle celebrity accounts and failures?",
        keyPoints: [
          { label: "Hybrid for celebrities", any: ["celebrit", "hybrid", "hot user", "many followers"] },
          { label: "Queue or async", any: ["queue", "kafka", "async", "worker"] },
          { label: "Sharding", any: ["shard", "partition"] },
        ],
      },
    ],
  },
  {
    id: "crawler",
    title: "A web crawler",
    scenario: "Design a crawler that discovers and stores pages for a search index.",
    stages: [
      {
        id: "requirements",
        title: "Requirements",
        prompt: "What should the crawler do and respect?",
        keyPoints: [
          { label: "Politeness or robots.txt", any: ["robots", "polite", "rate limit"] },
          { label: "Avoid duplicates", any: ["duplicate", "dedup", "seen", "visited"] },
          { label: "Freshness", any: ["fresh", "recrawl", "re-crawl", "update"] },
        ],
      },
      {
        id: "estimates",
        title: "Estimates",
        prompt: "Estimate pages per month, bandwidth and storage.",
        keyPoints: [
          { label: "Pages per month", any: ["billion", "million", "pages"] },
          { label: "Storage", any: ["tb", "pb", "storage", "gb"] },
          { label: "Bandwidth or rate", any: ["bandwidth", "per second", "qps", "/s"] },
        ],
      },
      {
        id: "components",
        title: "Components and data",
        prompt: "Describe the pipeline from URL to stored page.",
        keyPoints: [
          { label: "URL frontier or queue", any: ["frontier", "queue", "priority"] },
          { label: "Fetcher workers", any: ["fetch", "worker", "downloader"] },
          { label: "Parser and link extraction", any: ["pars", "extract", "link"] },
          { label: "Seen-URL store", any: ["bloom", "hash set", "set", "database", "visited"] },
        ],
      },
      {
        id: "scale",
        title: "Scale and trade-offs",
        prompt: "How does it scale across machines and handle failures?",
        keyPoints: [
          { label: "Partition by host", any: ["partition", "shard", "by host", "by domain", "consistent hash"] },
          { label: "Retries", any: ["retry", "retries", "backoff", "timeout"] },
          { label: "Trade-off named", any: ["trade-off", "tradeoff", "trade off", "freshness", "cost"] },
        ],
      },
    ],
  },
];
