import type { SupabaseClient } from "@supabase/supabase-js";
import type { PulseStatus, XPulse } from "./types";
import type { PulseProfile, PulseRecord } from "./generate";

export type PulseState = {
  status: Exclude<PulseStatus, "unconfigured">;
  attempts: number;
  claimedAt: string | null;
  error: string | null;
};

export type PulseStore = {
  /** False until the x_pulse migration runs; pulses then live in server memory. */
  readonly persisted: boolean;
  /** Today's state and the latest ready pulse up to today. */
  read(day: string): Promise<{ state: PulseState | null; pulse: XPulse | null }>;
  /** Reserves the day's single generation; false if it's ready, running, or
   * recently failed. */
  claim(day: string): Promise<boolean>;
  savedProfiles(ids: string[]): Promise<PulseProfile[]>;
  save(day: string, record: PulseRecord, pulse: XPulse): Promise<void>;
  fail(day: string, error: string): Promise<void>;
};

const PROFILE_TTL_MS = 7 * 86_400_000;

type DbError = { code?: string | null; message?: string | null } | null;
/** Table or function missing: the migration hasn't run. */
const missing = (error: DbError) =>
  Boolean(error) &&
  (["42P01", "42883", "PGRST202", "PGRST205"].includes(error!.code ?? "") ||
    /schema cache|does not exist/i.test(error!.message ?? ""));

/** Supabase-backed store (claims and failures follow the rules in the
 * migration's claim_x_pulse); falls back to server memory until the
 * migration runs. */
export function pulseStore(db: SupabaseClient | null): PulseStore {
  const memory = memoryStore();
  if (!db) return memory;
  let fallback = false;
  async function call<T>(
    run: () => Promise<{ data: T; error: DbError }>,
    offline: () => Promise<T>,
  ): Promise<T> {
    if (fallback) return offline();
    const { data, error } = await run();
    if (!error) return data;
    if (!missing(error)) throw new Error(`X pulse storage failed (${error.code ?? "unknown"}).`);
    fallback = true;
    return offline();
  }
  return {
    get persisted() {
      return !fallback;
    },
    async read(day) {
      const today = await call(
        async () => {
          const { data, error } = await db
            .from("x_pulse_days")
            .select("status, attempts, claimed_at, error")
            .eq("day", day)
            .maybeSingle();
          return { data: data as Record<string, unknown> | null, error };
        },
        async () => null,
      );
      if (fallback) return memory.read(day);
      const latest = await call(
        async () => {
          const { data, error } = await db
            .from("x_pulse_days")
            .select("pulse")
            .eq("status", "ready")
            .lte("day", day)
            .order("day", { ascending: false })
            .limit(1)
            .maybeSingle();
          return { data: (data as { pulse: XPulse | null } | null)?.pulse ?? null, error };
        },
        async () => null,
      );
      return {
        state: today
          ? {
              status: today.status as PulseState["status"],
              attempts: Number(today.attempts) || 0,
              claimedAt: (today.claimed_at as string | null) ?? null,
              error: (today.error as string | null) ?? null,
            }
          : null,
        pulse: latest,
      };
    },
    async claim(day) {
      return (
        (await call(
          async () => {
            const { data, error } = await db.rpc("claim_x_pulse", { p_day: day });
            return { data: data === true, error };
          },
          () => memory.claim(day),
        )) === true
      );
    },
    async savedProfiles(ids) {
      if (!ids.length) return [];
      return call(
        async () => {
          const { data, error } = await db
            .from("x_pulse_profiles")
            .select("profile")
            .in("id", ids.slice(0, 500))
            .gt("saved_at", new Date(Date.now() - PROFILE_TTL_MS).toISOString());
          return { data: ((data ?? []) as { profile: PulseProfile }[]).map((row) => row.profile), error };
        },
        () => memory.savedProfiles(ids),
      );
    },
    async save(day, record, pulse) {
      const now = new Date().toISOString();
      if (record.profiles.length)
        await call(
          async () => {
            const { error } = await db
              .from("x_pulse_profiles")
              .upsert(record.profiles.map((profile) => ({ id: profile.id, profile, saved_at: now })));
            return { data: null, error };
          },
          async () => null,
        );
      await call(
        async () => {
          const { error } = await db
            .from("x_pulse_days")
            .update({ status: "ready", pulse, error: null, claimed_at: null, updated_at: now })
            .eq("day", day);
          return { data: null, error };
        },
        () => memory.save(day, record, pulse),
      );
    },
    async fail(day, error) {
      await call(
        async () => {
          const { error: dbError } = await db
            .from("x_pulse_days")
            .update({ status: "failed", error: error.slice(0, 500), updated_at: new Date().toISOString() })
            .eq("day", day)
            .eq("status", "generating");
          return { data: null, error: dbError };
        },
        () => memory.fail(day, error),
      ).catch(() => {});
    },
  };
}

type MemoryState = {
  days: Map<string, PulseState & { pulse: XPulse | null }>;
  profiles: Map<string, PulseProfile & { savedAt: number }>;
};

// Survives dev-server module reloads.
const state: MemoryState = ((
  globalThis as { __xPulseStore?: MemoryState }
).__xPulseStore ??= { days: new Map(), profiles: new Map() });

/** The same rules as the claim_x_pulse function, for before the migration. */
export function memoryStore(): PulseStore {
  return {
    persisted: false,
    async read(day) {
      const today = state.days.get(day);
      const latest = Array.from(state.days.entries())
        .filter(([d, v]) => d <= day && v.status === "ready" && v.pulse)
        .sort(([a], [b]) => (a < b ? 1 : -1))[0];
      return {
        state: today
          ? {
              status: today.status,
              attempts: today.attempts,
              claimedAt: today.claimedAt,
              error: today.error,
            }
          : null,
        pulse: latest?.[1].pulse ?? null,
      };
    },
    async claim(day) {
      const now = Date.now();
      const existing = state.days.get(day) ?? {
        status: "failed" as const,
        attempts: 0,
        claimedAt: null,
        error: null,
        pulse: null,
      };
      const since = existing.claimedAt
        ? now - Date.parse(existing.claimedAt)
        : Infinity;
      if (existing.status === "ready") return false;
      if (existing.status === "generating" && since < 10 * 60_000) return false;
      if (
        existing.status === "failed" &&
        existing.attempts > 0 &&
        (existing.attempts >= 3 || since < 60 * 60_000)
      )
        return false;
      state.days.set(day, {
        ...existing,
        status: "generating",
        attempts: existing.attempts + 1,
        claimedAt: new Date(now).toISOString(),
        error: null,
      });
      return true;
    },
    async savedProfiles(ids) {
      const fresh = Date.now() - PROFILE_TTL_MS;
      return ids
        .map((id) => state.profiles.get(id))
        .filter((p): p is PulseProfile & { savedAt: number } =>
          Boolean(p && p.savedAt > fresh),
        )
        .map(({ savedAt: _savedAt, ...p }) => p);
    },
    async save(day, record, pulse) {
      for (const p of record.profiles)
        state.profiles.set(p.id, { ...p, savedAt: Date.now() });
      const existing = state.days.get(day);
      state.days.set(day, {
        status: "ready",
        attempts: existing?.attempts ?? 1,
        claimedAt: null,
        error: null,
        pulse,
      });
    },
    async fail(day, error) {
      const existing = state.days.get(day);
      if (existing?.status === "generating")
        state.days.set(day, { ...existing, status: "failed", error });
    },
  };
}
