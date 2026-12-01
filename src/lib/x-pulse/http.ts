import { waitUntil } from "@vercel/functions";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { XPulseResponse } from "./types";
import { xClient, type XClient } from "./client";
import { generatePulse } from "./generate";
import { pacificDay } from "./pacific";
import { pulseStore, type PulseStore } from "./store";

export type PulseDeps = {
  store: PulseStore;
  client: (() => XClient) | null;
  openAiKey: string | null;
  /** Runs work after the response is sent. */
  later: (task: () => Promise<void>) => void;
  /** Paid generation needs a durable store, except in local development. */
  requirePersistence: boolean;
  now?: () => number;
};

let db: SupabaseClient | null | undefined;
function database() {
  if (db !== undefined) return db;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  db = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return db;
}

/** An X API v2 app bearer token (pay-per-use reads). */
const bearer = () => process.env.X_BEARER_TOKEN?.trim() || null;

export function pulseDeps(): PulseDeps {
  const token = bearer();
  return {
    store: pulseStore(database()),
    client: token ? () => xClient({ bearerToken: token }) : null,
    openAiKey: process.env.OPENAI_API_KEY?.trim() || null,
    later: (task) => waitUntil(task()),
    requirePersistence: process.env.NODE_ENV === "production",
  };
}

const headers = { "Cache-Control": "private, no-store" };
const MIGRATION_MESSAGE = "Apply the x_pulse Supabase migration to start generating.";

/** Generates a claimed day. Failures are recorded so the next attempt
 * waits an hour. */
async function generateClaimed(deps: PulseDeps, day: string) {
  try {
    const { record, pulse } = await generatePulse({
      day,
      client: deps.client!(),
      openAiKey: deps.openAiKey!,
      savedProfiles: (ids) => deps.store.savedProfiles(ids),
      ...(deps.now ? { now: deps.now() } : {}),
    });
    await deps.store.save(day, record, pulse);
  } catch (error) {
    await deps.store.fail(
      day,
      error instanceof Error ? error.message : "Generation failed.",
    );
    console.error("X pulse generation failed", {
      name: error instanceof Error ? error.name : "Unknown",
      message: error instanceof Error ? error.message : undefined,
    });
    throw error;
  }
}

const configured = (deps: PulseDeps) => Boolean(deps.client && deps.openAiKey);
/** Without the migration, production would regenerate on every cold start. */
const durable = (deps: PulseDeps) => !deps.requirePersistence || deps.store.persisted;

/** Generates today's pulse unless it's ready, running or backing off. */
export async function runPulse(
  deps: PulseDeps,
  day: string,
): Promise<"generated" | "skipped"> {
  if (!configured(deps)) return "skipped";
  // Reading first detects a missing migration before any claim.
  await deps.store.read(day);
  if (!durable(deps)) return "skipped";
  if (!(await deps.store.claim(day))) return "skipped";
  await generateClaimed(deps, day);
  return "generated";
}

/** Today's pulse. The first visit of the day claims its one generation and
 * runs it after responding; until it's ready the latest earlier pulse shows. */
export async function readPulse(deps: PulseDeps) {
  try {
    const today = pacificDay(deps.now?.() ?? Date.now());
    const read = await deps.store.read(today);
    let state = read.state;
    const ready = configured(deps) && durable(deps);
    if (ready && state?.status !== "ready" && (await deps.store.claim(today))) {
      state = {
        status: "generating",
        attempts: (state?.attempts ?? 0) + 1,
        claimedAt: new Date().toISOString(),
        error: null,
      };
      deps.later(() => generateClaimed(deps, today).catch(() => {}));
    }
    const body: XPulseResponse = {
      today,
      status: !ready ? "unconfigured" : (state?.status ?? "generating"),
      error: !configured(deps)
        ? null
        : !durable(deps)
          ? MIGRATION_MESSAGE
          : state?.status === "failed"
            ? state.error
            : null,
      pulse: read.pulse,
      persisted: deps.store.persisted,
    };
    return Response.json(body, { headers });
  } catch (error) {
    console.error("X pulse unavailable", {
      name: error instanceof Error ? error.name : "Unknown",
      message: error instanceof Error ? error.message : undefined,
    });
    return Response.json(
      { error: "Today’s trends are unavailable right now." },
      { status: 503, headers },
    );
  }
}
