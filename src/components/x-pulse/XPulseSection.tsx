"use client";

// The X pulse page section. The briefing starts open and stays closed only
// for someone who closed it.
import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleAlert, Loader2, Radio } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { domainDot, TopicCard } from "./parts";
import { PulseBanner } from "./PulseBanner";
import {
  domainLabel,
  pulseDomains,
  type PulseDomain,
  type XPulseResponse,
} from "@/lib/x-pulse/types";

async function api(path: string) {
  const response = await fetch(path, { cache: "no-store", credentials: "include" });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "Today’s trends are unavailable right now.",
    );
  return data as XPulseResponse;
}

function Loading() {
  return (
    <div role="status" aria-label="Loading the X pulse" className="space-y-4">
      <Skeleton className="h-36 rounded-xl" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-72 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

const briefingKey = "x-pulse:briefing";

/** What's moving on X today across AI, frontier tech, national security,
 * robotics and life sciences, and who is leading each conversation. */
export function XPulseSection() {
  const [data, setData] = useState<XPulseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [domain, setDomain] = useState<PulseDomain | "all">("all");
  // Open by default; stays closed for someone who closed it.
  const [briefing, setBriefing] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(briefingKey) === "closed") setBriefing(false);
    } catch {
      /* Storage can be unavailable; the briefing starts open. */
    }
  }, []);
  const toggleBriefing = () =>
    setBriefing((open) => {
      try {
        localStorage.setItem(briefingKey, open ? "closed" : "open");
      } catch {
        /* Not remembered this time. */
      }
      return !open;
    });

  const load = useCallback(async () => {
    try {
      setData(await api("/api/pulse"));
      setError(null);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Today’s trends are unavailable.",
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // While today's pulse generates, check back until it's ready.
  const generating = data?.status === "generating";
  useEffect(() => {
    if (!generating) return;
    const timer = setInterval(() => void load(), 6_000);
    return () => clearInterval(timer);
  }, [generating, load]);

  const pulse = data?.pulse ?? null;
  const people = useMemo(
    () => new Map((pulse?.people ?? []).map((p) => [p.username, p])),
    [pulse],
  );
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: pulse?.topics.length ?? 0 };
    for (const t of pulse?.topics ?? []) c[t.domain] = (c[t.domain] ?? 0) + 1;
    return c;
  }, [pulse]);
  const topics = (pulse?.topics ?? []).filter(
    (t) => domain === "all" || t.domain === domain,
  );

  return (
    <section aria-labelledby="x-pulse-title" className="w-full">
      <h2 id="x-pulse-title" className="sr-only">
        Today on X
      </h2>
      {error && !data && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-zinc-950 dark:text-red-400"
        >
          <span className="inline-flex items-center gap-2">
            <CircleAlert aria-hidden className="h-4 w-4" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-8 items-center rounded-md border border-neutral-200 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-50 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            Try again
          </button>
        </div>
      )}

      {!data && !error ? (
        <Loading />
      ) : !pulse && data ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-950">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-neutral-100 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300 [&_svg]:h-5 [&_svg]:w-5">
            {data.status === "generating" ? (
              <Loader2 aria-hidden className="animate-spin" />
            ) : (
              <Radio aria-hidden />
            )}
          </span>
          <p className="mt-4 text-sm font-medium text-neutral-950 dark:text-white">
            {data.status === "unconfigured"
              ? data.error
                ? "Set up storage to see today’s trends"
                : "Connect X to see today’s trends"
              : data.status === "failed"
                ? "Today’s trends couldn’t be generated"
                : "Generating today’s trends"}
          </p>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-neutral-500 dark:text-zinc-400">
            {data.status === "unconfigured"
              ? (data.error ?? "Add X_BEARER_TOKEN and OPENAI_API_KEY to the environment.")
              : data.status === "failed"
                ? `${data.error ?? "X didn’t respond."} It retries automatically within the hour.`
                : "Reading the day’s X posts and news and grouping them into topics. This usually takes under a minute, once a day."}
          </p>
        </div>
      ) : pulse && data ? (
        <div className="space-y-5">
          <PulseBanner
            pulse={pulse}
            today={data.today}
            generating={data.status === "generating"}
            people={people}
            briefingOpen={briefing}
            onToggleBriefing={toggleBriefing}
          />
          {briefing && (
            <div className="animate-overlay-in space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="-mx-1 max-w-full overflow-x-auto px-1 [scrollbar-width:none]">
                  <Tabs
                    value={domain}
                    onValueChange={(value) => setDomain(value as typeof domain)}
                  >
                    <TabsList aria-label="Domain" className="bg-neutral-100 dark:bg-zinc-900">
                      {(["all", ...pulseDomains.map((d) => d.id)] as const).map(
                        (id) => (
                          <TabsTrigger
                            key={id}
                            value={id}
                            className="gap-1.5 text-neutral-600 data-[state=active]:bg-white data-[state=active]:text-neutral-950 dark:text-zinc-400 dark:data-[state=active]:bg-zinc-800 dark:data-[state=active]:text-white"
                          >
                            {id !== "all" && (
                              <span
                                aria-hidden
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  domainDot[id],
                                )}
                              />
                            )}
                            {id === "all" ? "All topics" : domainLabel(id)}
                            <span className="text-xs tabular-nums text-neutral-400 dark:text-zinc-500">
                              {counts[id] ?? 0}
                            </span>
                          </TabsTrigger>
                        ),
                      )}
                    </TabsList>
                  </Tabs>
                </div>
                {!data.persisted && (
                  <p
                    className="text-xs text-neutral-400 dark:text-zinc-500"
                    title="Apply supabase/migrations/20261126183000_x_pulse.sql to keep each day."
                  >
                    Not saved: apply the x_pulse migration
                  </p>
                )}
              </div>
              {pulse.warnings.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {pulse.warnings.join(" ")}
                </p>
              )}
              {topics.length ? (
                <div className="grid items-start gap-4 md:grid-cols-2">
                  {topics.map((topic) => (
                    <TopicCard
                      key={topic.id}
                      topic={topic}
                      people={people}
                      rank={pulse.topics.indexOf(topic) + 1}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400">
                  No {domain !== "all" && domainLabel(domain)} topics stood out
                  today.
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
