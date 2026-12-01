import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { generatePulse, parseTopics, pulseWindow, type PulseProfile } from "../src/lib/x-pulse/generate";
import { memoryStore, type PulseStore } from "../src/lib/x-pulse/store";
import { readPulse, runPulse, type PulseDeps } from "../src/lib/x-pulse/http";
import type { XClient } from "../src/lib/x-pulse/client";
import type { XPulse, XPulseResponse } from "../src/lib/x-pulse/types";

test("the pulse covers the 24 hours before generation", () => {
  const now = Date.parse("2026-11-25T14:07:00Z");
  const window = pulseWindow(now);
  assert.equal(window.end.getTime() - window.start.getTime(), 24 * 3_600_000);
  assert.ok(window.end.getTime() <= now - 10_000);
});

const ada: PulseProfile = {
  id: "1", username: "ada", name: "Ada Analyst", avatarUrl: null, bio: "Saved earlier",
  location: null, website: null, followers: 5000, verified: true, verifiedType: "blue",
};

function fakeClient(lookups: string[][]): XClient {
  const posts = [
    { id: "10", text: "New frontier model released today", author_id: "1",
      public_metrics: { like_count: 120, retweet_count: 30, reply_count: 5, quote_count: 2 } },
    { id: "11", text: "Humanoid robot pilot in a warehouse", author_id: "2",
      public_metrics: { like_count: 40, retweet_count: 4, reply_count: 1, quote_count: 0 } },
    { id: "12", text: "Unrelated chatter", author_id: "3", public_metrics: { like_count: 1 } },
  ];
  const usage = { posts: 0, users: 0, stories: 0 };
  return {
    usage,
    async searchNews() {
      usage.stories += 1;
      return [{ id: "s1", name: "Lab ships model", cluster_posts_results: [{ post_id: "10" }] }];
    },
    async searchPosts() {
      usage.posts += posts.length;
      return posts;
    },
    async lookupPosts() { return []; },
    async lookupUsers(ids) {
      lookups.push(ids);
      usage.users += ids.length;
      return ids.map((id) => ({
        id, username: `user${id}`, name: `User ${id}`,
        profile_image_url: `https://pbs.twimg.com/profile_images/${id}/a_normal.jpg`,
        public_metrics: { followers_count: 10 },
      }));
    },
  };
}

function modelReply(body: unknown, requests: unknown[] = []): typeof fetch {
  return async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json({
      id: "resp_1", status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(body) }] }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });
  };
}

const topicsReply = {
  headline: "A model launch led the day.",
  topics: [
    { title: "Frontier model launch", domain: "ai", momentum: "surging", summary: "A lab shipped a model.",
      whyItMatters: "Raises the bar for agents.", keywords: ["models"], storyIds: ["s1", "invented-story"],
      postIds: ["10", "999"], people: [{ author: "@Ada", reason: "Broke the news." }, { author: "ghost", reason: "Does not exist." }] },
    { title: "Warehouse humanoids", domain: "robotics", momentum: "steady", summary: "A pilot started.",
      whyItMatters: "Physical AI demand.", keywords: [], storyIds: [], postIds: ["11"],
      people: [{ author: "user:2", reason: "Ran the pilot." }] },
    { title: "Bad domain", domain: "crypto", momentum: "steady", summary: "x", whyItMatters: "y",
      keywords: [], storyIds: [], postIds: ["12"], people: [] },
  ],
};

test("reads only unsaved profiles of people shown, keeps only real ids, and asks for strict JSON", async () => {
  const lookups: string[][] = [];
  const requests: { text?: { format?: { strict?: boolean; type?: string } }; model?: string }[] = [];
  const { record, pulse } = await generatePulse({
    day: "2026-11-25", client: fakeClient(lookups), openAiKey: "test", model: "test-model",
    now: Date.parse("2026-11-25T14:07:00Z"),
    savedProfiles: async (ids) => ids.filter((id) => id === "1").map(() => ada),
    fetch: modelReply(topicsReply, requests),
  });
  assert.equal(requests[0]!.text?.format?.type, "json_schema");
  assert.equal(requests[0]!.text?.format?.strict, true);
  // Ada was saved; only author 2 is read from X, and author 3 (not shown) never is.
  assert.deepEqual(lookups, [["2"]]);
  assert.deepEqual(record.profiles.map((p) => p.id), ["2"]);
  assert.equal(record.profiles[0]!.avatarUrl, "https://pbs.twimg.com/profile_images/2/a_400x400.jpg");
  assert.deepEqual(record.posts.map((p) => p.id).sort(), ["10", "11"]);
  assert.deepEqual(record.topics.map((t) => t.domain), ["ai", "robotics"], "invalid domain dropped");
  const [launch, robots] = record.topics;
  assert.deepEqual(launch!.postIds, ["10"]);
  assert.deepEqual(launch!.stories, [{ id: "s1", name: "Lab ships model" }]);
  assert.deepEqual(launch!.people.map((p) => p.id), ["1"]);
  assert.deepEqual(robots!.people.map((p) => p.id), ["2"]);
  assert.equal(pulse.people.find((p) => p.username === "ada")!.bio, "Saved earlier");
  assert.equal(pulse.topics[1]!.posts[0]!.url, "https://x.com/user2/status/11");
});

test("model output is validated and provider errors never leak their text", async () => {
  assert.deepEqual(parseTopics({ topics: [{ title: "x" }, null, "nope"] }).topics, []);
  assert.equal(parseTopics(null).headline, "");
  await assert.rejects(
    generatePulse({
      day: "2026-11-25", client: fakeClient([]), openAiKey: "test", model: "m", savedProfiles: async () => [],
      fetch: async () => new Response("secret account detail", { status: 429 }),
    }),
    (error: Error) => /OpenAI 429/.test(error.message) && !/secret/.test(error.message),
  );
  await assert.rejects(
    generatePulse({
      day: "2026-11-25", client: fakeClient([]), openAiKey: "test", model: "m", savedProfiles: async () => [],
      fetch: modelReply({ headline: "", topics: [] }),
    }),
    /no topics/,
  );
});

test("a day generates once; failures wait an hour and stop after three", async () => {
  const store = memoryStore();
  const day = "2099-01-01";
  assert.equal(await store.claim(day), true);
  assert.equal(await store.claim(day), false, "already generating");
  await store.fail(day, "X credits");
  assert.equal(await store.claim(day), false, "backing off after a failure");
  const read = await store.read(day);
  assert.equal(read.state?.status, "failed");
  assert.equal(read.state?.error, "X credits");
});

test("the migration keeps pulses private and claims a day once, with the same backoff", async () => {
  const db = new PGlite();
  const claim = async (day: string) =>
    (await db.query<{ claimed: boolean }>("select public.claim_x_pulse($1::date) claimed", [day])).rows[0]!.claimed;
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;");
    await db.exec(readFileSync(new URL("../supabase/migrations/20260101000000_x_pulse.sql", import.meta.url), "utf8"));
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(db.query("SELECT * FROM x_pulse_days"), /permission denied/);
      await assert.rejects(claim("2026-11-26"), /permission denied/);
      await db.exec("RESET ROLE");
    }
    await db.exec("SET ROLE service_role");
    assert.equal(await claim("2026-11-26"), true);
    assert.equal(await claim("2026-11-26"), false, "already generating");
    await db.exec("UPDATE x_pulse_days SET status='failed', error='X credits' WHERE day='2026-11-26'");
    assert.equal(await claim("2026-11-26"), false, "failed within the hour");
    await db.exec("UPDATE x_pulse_days SET claimed_at = now() - interval '2 hours' WHERE day='2026-11-26'");
    assert.equal(await claim("2026-11-26"), true, "retries after an hour");
    await db.exec("UPDATE x_pulse_days SET status='failed', attempts=3, claimed_at = now() - interval '2 hours' WHERE day='2026-11-26'");
    assert.equal(await claim("2026-11-26"), false, "stops after three attempts");
    await db.exec(`UPDATE x_pulse_days SET status='ready', pulse='{"day":"2026-11-26"}' WHERE day='2026-11-26'`);
    assert.equal(await claim("2026-11-26"), false, "ready days never regenerate");
    await assert.rejects(db.exec("UPDATE x_pulse_days SET status='ready', pulse=null"), /check constraint/);
    await assert.rejects(db.exec("DELETE FROM x_pulse_days"), /permission denied/);
  } finally {
    await db.close();
  }
});

const samplePulse = { day: "2026-11-25", headline: "Yesterday", topics: [], people: [{ username: "ada" }] } as unknown as XPulse;

function deps(overrides: Partial<PulseDeps> & { store: PulseStore }): PulseDeps & { scheduled: number } {
  const result = {
    client: () => fakeClient([]),
    openAiKey: "test",
    later: () => { result.scheduled += 1; },
    requirePersistence: false,
    now: () => Date.parse("2026-11-26T18:00:00Z"),
    scheduled: 0,
    ...overrides,
  };
  return result;
}

test("the first visit of the day claims generation and shows the latest earlier pulse meanwhile", async () => {
  const store = memoryStore();
  await store.claim("2026-11-25");
  await store.save("2026-11-25", { profiles: [] } as never, samplePulse);
  const d = deps({ store });
  const body = (await (await readPulse(d)).json()) as XPulseResponse;
  assert.equal(body.today, "2026-11-26");
  assert.equal(body.status, "generating");
  assert.equal(body.pulse?.headline, "Yesterday");
  assert.equal(d.scheduled, 1);
  await readPulse(d);
  assert.equal(d.scheduled, 1, "a second visit does not generate again");
});

test("production never spends X credits without durable storage", async () => {
  const store = { ...memoryStore(), persisted: false } as PulseStore;
  const d = deps({ store, requirePersistence: true, now: () => Date.parse("2026-12-01T18:00:00Z") });
  const body = (await (await readPulse(d)).json()) as XPulseResponse;
  assert.equal(body.status, "unconfigured");
  assert.match(body.error ?? "", /migration/);
  assert.equal(d.scheduled, 0);
  assert.equal(await runPulse(d, "2026-12-01"), "skipped");
  const unconfigured = deps({ store: memoryStore(), client: null, now: () => Date.parse("2026-12-02T18:00:00Z") });
  const missing = (await (await readPulse(unconfigured)).json()) as XPulseResponse;
  assert.equal(missing.status, "unconfigured");
  assert.equal(missing.error, null);
  assert.equal(unconfigured.scheduled, 0);
});
