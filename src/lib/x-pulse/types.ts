/** What frontier tech, AI, national security, robotics and life sciences
 * conversations are moving on X
 * on a given Pacific day, grouped into topics with the people leading them. */

export const pulseDomains = [
  { id: "ai", label: "AI" },
  { id: "frontier_tech", label: "Frontier tech" },
  { id: "national_security", label: "National security" },
  { id: "robotics", label: "Robotics" },
  { id: "life_sciences", label: "Life sciences & pharma" },
] as const;

export type PulseDomain = (typeof pulseDomains)[number]["id"];

export const pulseDomainIds = pulseDomains.map((d) => d.id) as [
  PulseDomain,
  ...PulseDomain[],
];

export const domainLabel = (domain: PulseDomain) =>
  pulseDomains.find((d) => d.id === domain)?.label ?? domain;

export type PulseMetrics = {
  likes: number;
  reposts: number;
  replies: number;
  quotes: number;
  impressions: number | null;
};

export type PulsePost = {
  id: string;
  text: string;
  createdAt: string | null;
  /** The author's X username. */
  author: string;
  metrics: PulseMetrics;
  url: string;
};

export type PulsePerson = {
  id: string;
  username: string;
  name: string;
  /** A 400×400 profile photo on pbs.twimg.com. */
  avatarUrl: string | null;
  bio: string;
  location: string | null;
  website: string | null;
  followers: number;
  verified: boolean;
  verifiedType: string | null;
  /** Topic ids this person is a key voice on. */
  topics: string[];
  /** Engagement on their posts in the day's sample. */
  engagement: number;
  posts: number;
  url: string;
};

export type PulseTopic = {
  id: string;
  title: string;
  domain: PulseDomain;
  momentum: "surging" | "rising" | "steady";
  summary: string;
  whyItMatters: string;
  keywords: string[];
  engagement: number;
  postCount: number;
  people: { username: string; reason: string }[];
  posts: PulsePost[];
  stories: { id: string; name: string }[];
};

export type XPulse = {
  /** Pacific calendar day, YYYY-MM-DD. */
  day: string;
  /** Always the 24 hours before generation. */
  rolling: boolean;
  window: { start: string; end: string };
  generatedAt: string;
  model: string;
  headline: string;
  topics: PulseTopic[];
  people: PulsePerson[];
  stats: {
    posts: number;
    stories: number;
    people: number;
    /** X API pay-per-use estimate for this run, before X's same-day
     * deduplication. */
    estimatedCostUsd: number;
  };
  warnings: string[];
};

/** Today's generation state. */
export type PulseStatus = "ready" | "generating" | "failed" | "unconfigured";

export type XPulseResponse = {
  /** Pacific day, YYYY-MM-DD. */
  today: string;
  status: PulseStatus;
  /** Why today's generation failed, or what setup is missing. */
  error: string | null;
  /** Today's pulse, or the latest earlier one while today's is generating. */
  pulse: XPulse | null;
  /** Whether pulses are kept in the database (x_pulse migration). */
  persisted: boolean;
};
