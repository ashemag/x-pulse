"use client";

// Shared pieces of the X pulse UI: avatars, posts, badges and topic cards.
import { useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  Heart,
  MessageCircle,
  Minus,
  Radio,
  Repeat2,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { domainLabel } from "@/lib/x-pulse/types";
import type {
  PulseDomain,
  PulsePerson,
  PulsePost,
  PulseTopic,
} from "@/lib/x-pulse/types";

export const pad = (n: number) => String(n).padStart(2, "0");

export const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const domainDot: Record<PulseDomain, string> = {
  ai: "bg-violet-500",
  frontier_tech: "bg-amber-500",
  national_security: "bg-sky-600",
  robotics: "bg-teal-500",
  life_sciences: "bg-rose-500",
};

export function dayLabel(day: string, today: string) {
  const noon = (d: string) => Date.parse(`${d}T12:00:00Z`);
  const diff = Math.round((noon(today) - noon(day)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(noon(day)));
}

export const time = (iso: string) =>
  new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Los_Angeles",
    timeZoneName: "short",
  }).format(new Date(iso));

export function Avatar({
  person,
  className,
}: {
  person: Pick<PulsePerson, "name" | "avatarUrl"> | undefined;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = (person?.name ?? "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return person?.avatarUrl && !failed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={person.avatarUrl}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn(
        "h-9 w-9 shrink-0 rounded-full bg-neutral-100 object-cover ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/10",
        className,
      )}
    />
  ) : (
    <span
      aria-hidden
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-neutral-100 text-xs font-medium text-neutral-500 dark:bg-zinc-800 dark:text-zinc-400",
        className,
      )}
    >
      {initials}
    </span>
  );
}

export function Verified({ person }: { person: PulsePerson | undefined }) {
  if (!person?.verified) return null;
  return (
    <BadgeCheck
      aria-label="Verified"
      className={cn(
        "h-3.5 w-3.5 shrink-0",
        person.verifiedType === "government"
          ? "text-neutral-500"
          : person.verifiedType === "business"
            ? "text-amber-500"
            : "text-sky-500",
      )}
    />
  );
}

export function Momentum({ value }: { value: PulseTopic["momentum"] }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        value === "surging"
          ? "font-medium text-emerald-700 dark:text-emerald-400"
          : value === "rising"
            ? "text-emerald-600 dark:text-emerald-500"
            : "text-neutral-500 dark:text-zinc-400",
      )}
    >
      {value === "steady" ? (
        <Minus aria-hidden className="h-3 w-3" />
      ) : (
        <TrendingUp aria-hidden className="h-3 w-3" />
      )}
      {value === "surging"
        ? "Surging"
        : value === "rising"
          ? "Rising"
          : "Steady"}
    </span>
  );
}

/** X returns post text HTML-escaped; show it as written. */
export const postText = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

export function Post({
  post,
  person,
  flat,
}: {
  post: PulsePost;
  person: PulsePerson | undefined;
  /** A row in a list instead of a boxed card. */
  flat?: boolean;
}) {
  return (
    <a
      href={post.url}
      target="_blank"
      rel="noreferrer noopener"
      className={cn(
        "group block transition-colors",
        flat
          ? "px-5 py-3.5 hover:bg-neutral-50/80 dark:hover:bg-zinc-900/60"
          : "rounded-lg border border-neutral-200/80 bg-neutral-50/60 p-3 hover:border-neutral-300 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-900",
      )}
    >
      <div className="flex items-center gap-2">
        <Avatar person={person} className="h-6 w-6 text-[10px]" />
        <span className="truncate text-xs font-medium text-neutral-900 dark:text-zinc-100">
          {person?.name ?? post.author}
        </span>
        <Verified person={person} />
        <span className="truncate text-xs text-neutral-500 dark:text-zinc-500">
          @{post.author}
        </span>
        <ArrowUpRight
          aria-hidden
          className="ml-auto h-3.5 w-3.5 shrink-0 text-neutral-300 transition-colors group-hover:text-neutral-600 dark:text-zinc-600 dark:group-hover:text-zinc-300"
        />
      </div>
      <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-neutral-700 [overflow-wrap:anywhere] dark:text-zinc-300">
        {postText(post.text)}
      </p>
      <div className="mt-2 flex items-center gap-4 text-xs tabular-nums text-neutral-500 dark:text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <Heart aria-hidden className="h-3 w-3" />
          {compact.format(post.metrics.likes)}
          <span className="sr-only">likes</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Repeat2 aria-hidden className="h-3.5 w-3.5" />
          {compact.format(post.metrics.reposts + post.metrics.quotes)}
          <span className="sr-only">reposts</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <MessageCircle aria-hidden className="h-3 w-3" />
          {compact.format(post.metrics.replies)}
          <span className="sr-only">replies</span>
        </span>
        {post.metrics.impressions ? (
          <span className="ml-auto">
            {compact.format(post.metrics.impressions)} views
          </span>
        ) : null}
      </div>
    </a>
  );
}

export function StoryBadge({ name }: { name: string }) {
  return (
    <span
      title="X News story"
      className="inline-flex max-w-full items-center gap-1 rounded-md border border-neutral-200 px-2 py-0.5 text-xs text-neutral-600 dark:border-zinc-700 dark:text-zinc-300"
    >
      <Radio aria-hidden className="h-3 w-3 shrink-0" />
      {name}
    </span>
  );
}

export function KeywordBadge({ keyword }: { keyword: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300">
      {keyword}
    </span>
  );
}

/** A topic as the full briefing shows it. With `focus`, that person's posts
 * come first. */
export function TopicCard({
  topic,
  people,
  rank,
  focus,
}: {
  topic: PulseTopic;
  people: Map<string, PulsePerson>;
  rank: number;
  focus?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const posts = focus
    ? [...topic.posts].sort(
        (a, b) =>
          Number(b.author.toLowerCase() === focus.toLowerCase()) -
          Number(a.author.toLowerCase() === focus.toLowerCase()),
      )
    : topic.posts;
  const shown = expanded ? posts : posts.slice(0, 2);
  return (
    <article
      aria-labelledby={`topic-${topic.id}`}
      className="flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="space-y-3 p-5">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="tabular-nums text-neutral-400 dark:text-zinc-500">{pad(rank)}</span>
          <span className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-zinc-300">
            <span
              aria-hidden
              className={cn("h-1.5 w-1.5 rounded-full", domainDot[topic.domain])}
            />
            {domainLabel(topic.domain)}
          </span>
          <Momentum value={topic.momentum} />
          {topic.engagement > 0 && (
            <span className="ml-auto tabular-nums text-neutral-400 dark:text-zinc-500">
              {compact.format(topic.engagement)}
            </span>
          )}
        </div>
        <h3
          id={`topic-${topic.id}`}
          className="text-[15px] font-semibold leading-snug tracking-tight text-neutral-950 [text-wrap:balance] dark:text-white"
        >
          {topic.title}
        </h3>
        <p className="text-sm leading-relaxed text-neutral-600 dark:text-zinc-400">
          {topic.summary}
        </p>
        <div className="rounded-lg bg-neutral-50 px-3 py-2.5 dark:bg-zinc-900">
          <p className="text-xs font-medium text-neutral-500 dark:text-zinc-500">Why it matters</p>
          <p className="mt-0.5 text-sm leading-relaxed text-neutral-700 dark:text-zinc-300">
            {topic.whyItMatters}
          </p>
        </div>
        {topic.people.length > 0 && (
          <div className="flex items-center gap-2.5 pt-1">
            <div className="flex -space-x-1.5">
              {topic.people.slice(0, 4).map(({ username }) => (
                <Avatar
                  key={username}
                  person={people.get(username)}
                  className="h-6 w-6 text-[9px] ring-2 ring-white dark:ring-zinc-950"
                />
              ))}
            </div>
            <p className="min-w-0 truncate text-xs text-neutral-500 dark:text-zinc-500">
              {topic.people
                .slice(0, 3)
                .map(
                  ({ username }) =>
                    people.get(username)?.name ?? `@${username}`,
                )
                .join(", ")}
              {topic.people.length > 3 && ` +${topic.people.length - 3}`}
            </p>
          </div>
        )}
      </div>

      {shown.length > 0 && (
        <div className="divide-y divide-neutral-100 border-t border-neutral-100 dark:divide-zinc-800 dark:border-zinc-800">
          {shown.map((post) => (
            <Post
              key={post.id}
              post={post}
              person={people.get(post.author)}
              flat
            />
          ))}
          {topic.posts.length > 2 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="w-full px-5 py-2.5 text-left text-xs text-neutral-500 outline-none transition-colors hover:bg-neutral-50/80 hover:text-neutral-900 focus-visible:bg-neutral-50 dark:text-zinc-500 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-100"
            >
              {expanded
                ? "Show fewer posts"
                : `Show ${topic.posts.length - 2} more ${topic.posts.length - 2 === 1 ? "post" : "posts"}`}
            </button>
          )}
        </div>
      )}

      {(topic.keywords.length > 0 || topic.stories.length > 0) && (
        <div className="mt-auto flex flex-wrap gap-1.5 border-t border-neutral-100 px-5 py-3 dark:border-zinc-800">
          {topic.stories.map((story) => (
            <StoryBadge key={story.id} name={story.name} />
          ))}
          {topic.keywords.map((keyword) => (
            <KeywordBadge key={keyword} keyword={keyword} />
          ))}
        </div>
      )}
    </article>
  );
}

export function XLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("h-3 w-3", className)}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817-5.966 6.817H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
