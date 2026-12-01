"use client";

// The day's pulse as a banner: headline, topic ticker, topic and person detail.
import { useEffect, useId, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Link2,
  MapPin,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  domainLabel,
  type PulsePerson,
  type PulseTopic,
  type XPulse,
} from "@/lib/x-pulse/types";
import {
  Avatar,
  compact,
  dayLabel,
  domainDot,
  Momentum,
  Post,
  time,
  TopicCard,
  Verified,
  XLogo,
  KeywordBadge,
  pad,
  StoryBadge,
} from "./parts";

const iconButton =
  "inline-flex h-7 w-7 items-center justify-center rounded-md text-neutral-500 outline-none transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-300 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white [&_svg]:h-4 [&_svg]:w-4";

/** The summary's opening sentence, for the ticker. */
const oneLiner = (summary: string) =>
  summary.split(/(?<=[.!?])\s+/)[0] ?? summary;

function TickerItem({
  topic,
  rank,
  people,
  open,
  hidden,
  controls,
  onSelect,
}: {
  topic: PulseTopic;
  rank: number;
  people: Map<string, PulsePerson>;
  open: boolean;
  hidden?: boolean;
  controls: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-expanded={open}
      aria-controls={controls}
      tabIndex={hidden ? -1 : undefined}
      title={topic.summary}
      className={cn(
        "group/item flex w-[30rem] shrink-0 flex-col gap-0.5 border-r border-neutral-100 px-4 py-3 text-left transition-colors outline-none focus-visible:bg-neutral-50 dark:border-zinc-800 dark:focus-visible:bg-zinc-900",
        open ? "bg-neutral-100/80 dark:bg-zinc-800/80" : "hover:bg-neutral-50 dark:hover:bg-zinc-900",
      )}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="flex w-8 shrink-0 items-center gap-2">
          <span className="text-[11px] text-neutral-400 tabular-nums dark:text-zinc-500">
            {pad(rank)}
          </span>
          <span
            aria-hidden
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              domainDot[topic.domain],
            )}
          />
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm",
            open
              ? "font-medium text-neutral-950 dark:text-white"
              : "text-neutral-800 group-hover/item:text-neutral-950 dark:text-zinc-200 dark:group-hover/item:text-white",
          )}
        >
          {topic.title}
        </span>
        {topic.people.length > 0 && (
          <span aria-hidden className="flex shrink-0 -space-x-1.5">
            {topic.people.slice(0, 3).map(({ username }) => (
              <Avatar
                key={username}
                person={people.get(username)}
                className="h-5 w-5 text-[8px] ring-2 ring-white dark:ring-zinc-950"
              />
            ))}
          </span>
        )}
        {topic.engagement > 0 && (
          <span className="shrink-0 text-xs text-neutral-400 tabular-nums dark:text-zinc-500">
            {compact.format(topic.engagement)}
          </span>
        )}
      </span>
      <span className="truncate pl-[2.625rem] text-xs text-neutral-500 dark:text-zinc-400">
        {oneLiner(topic.summary)}
      </span>
    </button>
  );
}

function Detail({
  id,
  topic,
  rank,
  total,
  people,
  onStep,
  onClose,
}: {
  id: string;
  topic: PulseTopic;
  rank: number;
  total: number;
  people: Map<string, PulsePerson>;
  onStep: (by: number) => void;
  onClose: () => void;
}) {
  const voices = topic.people.slice(0, 4);
  return (
    <div
      id={id}
      role="region"
      aria-labelledby={`${id}-title`}
      className="animate-overlay-in border-t border-neutral-200 dark:border-zinc-800"
    >
      <div className="flex items-center gap-3 px-5 pt-4 sm:px-6">
        <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-zinc-300">
          <span
            aria-hidden
            className={cn("h-1.5 w-1.5 rounded-full", domainDot[topic.domain])}
          />
          {domainLabel(topic.domain)}
        </span>
        <Momentum value={topic.momentum} />
        <div className="ml-auto flex items-center gap-0.5">
          <span className="mr-1.5 text-xs text-neutral-400 tabular-nums dark:text-zinc-500">
            {rank} of {total}
          </span>
          <button
            type="button"
            className={iconButton}
            aria-label="Previous topic"
            onClick={() => onStep(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            className={iconButton}
            aria-label="Next topic"
            onClick={() => onStep(1)}
          >
            <ChevronRight />
          </button>
          <button
            type="button"
            className={iconButton}
            aria-label="Close topic"
            onClick={onClose}
          >
            <X />
          </button>
        </div>
      </div>

      <div className="grid gap-8 px-5 pt-2 pb-6 sm:px-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <h3
            id={`${id}-title`}
            className="text-lg font-semibold tracking-tight [text-wrap:balance] text-neutral-950 dark:text-white"
          >
            {topic.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-zinc-300">
            {topic.summary}
          </p>
          <p className="mt-3 border-l-2 border-neutral-200 pl-3 text-sm leading-relaxed text-neutral-500 dark:border-zinc-800 dark:text-zinc-400">
            <span className="font-medium text-neutral-700 dark:text-zinc-300">
              Why it matters.{" "}
            </span>
            {topic.whyItMatters}
          </p>
          {(topic.stories.length > 0 || topic.keywords.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {topic.stories.map((story) => (
                <StoryBadge key={story.id} name={story.name} />
              ))}
              {topic.keywords.map((keyword) => (
                <KeywordBadge key={keyword} keyword={keyword} />
              ))}
            </div>
          )}
          <p className="mt-4 text-xs text-neutral-400 tabular-nums dark:text-zinc-500">
            {compact.format(topic.engagement)} engagements ·{" "}
            {compact.format(topic.postCount)} posts
          </p>
        </div>

        <div className="min-w-0 space-y-5">
          {voices.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-neutral-500 dark:text-zinc-400">
                Leading voices
              </h4>
              <ul className="mt-2 space-y-3">
                {voices.map(({ username, reason }) => {
                  const person = people.get(username);
                  return (
                    <li key={username} className="flex gap-3">
                      <Avatar person={person} className="h-8 w-8" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={person?.url ?? `https://x.com/${username}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="truncate text-sm font-medium text-neutral-950 hover:underline dark:text-white"
                          >
                            {person?.name ?? `@${username}`}
                          </a>
                          <Verified person={person} />
                          <span className="truncate text-xs text-neutral-500 dark:text-zinc-400">
                            @{username}
                          </span>
                        </div>
                        {reason && (
                          <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-neutral-500 dark:text-zinc-400">
                            {reason}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {topic.posts.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-neutral-500 dark:text-zinc-400">
                Top posts
              </h4>
              <div className="mt-2 space-y-2">
                {topic.posts.slice(0, 2).map((post) => (
                  <Post
                    key={post.id}
                    post={post}
                    person={people.get(post.author)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PlayerCard({
  person,
  open,
  controls,
  onSelect,
}: {
  person: PulsePerson;
  open: boolean;
  controls: string;
  onSelect: () => void;
}) {
  return (
    <li className="shrink-0 snap-start">
      <button
        type="button"
        onClick={onSelect}
        aria-expanded={open}
        aria-controls={controls}
        className={cn(
          "flex h-full w-64 flex-col gap-2 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          open
            ? "border-neutral-900 bg-neutral-50 dark:border-zinc-300 dark:bg-zinc-900"
            : "border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50/60 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/60",
        )}
      >
        <span className="flex items-center gap-2.5">
          <Avatar person={person} className="h-9 w-9" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1">
              <span className="truncate text-sm font-medium text-neutral-950 dark:text-white">
                {person.name}
              </span>
              <Verified person={person} />
            </span>
            <span className="block truncate text-xs text-neutral-500 tabular-nums dark:text-zinc-400">
              {compact.format(person.followers)} followers
            </span>
          </span>
        </span>
        {person.bio && (
          <span className="line-clamp-2 text-xs leading-5 text-neutral-600 [overflow-wrap:anywhere] dark:text-zinc-300">
            {person.bio}
          </span>
        )}
      </button>
    </li>
  );
}

function PersonDetail({
  id,
  person,
  topics,
  posts,
  people,
  onClose,
}: {
  id: string;
  person: PulsePerson;
  topics: { topic: PulseTopic; rank: number }[];
  posts: PulseTopic["posts"];
  people: Map<string, PulsePerson>;
  onClose: () => void;
}) {
  return (
    <div
      id={id}
      role="region"
      aria-labelledby={`${id}-title`}
      className="animate-overlay-in border-t border-neutral-200 dark:border-zinc-800"
    >
      <div className="grid gap-8 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <div className="flex items-start gap-4">
            <Avatar person={person} className="h-14 w-14" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <a
                  id={`${id}-title`}
                  href={person.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="truncate text-lg font-semibold tracking-tight text-neutral-950 hover:underline dark:text-white"
                >
                  {person.name}
                </a>
                <Verified person={person} />
              </div>
              <p className="text-sm text-neutral-500 tabular-nums dark:text-zinc-400">
                @{person.username} · {compact.format(person.followers)}{" "}
                followers
              </p>
            </div>
            <button
            type="button"
            className={iconButton}
              aria-label="Close person"
              onClick={onClose}
            >
              <X />
            </button>
          </div>
          {person.bio && (
            <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-neutral-700 [overflow-wrap:anywhere] dark:text-zinc-300">
              {person.bio}
            </p>
          )}
          {(person.location || person.website) && (
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500 dark:text-zinc-400">
              {person.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden className="h-3.5 w-3.5" />
                  {person.location}
                </span>
              )}
              {person.website && (
                <a
                  href={person.website}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 hover:text-neutral-900 dark:hover:text-white"
                >
                  <Link2 aria-hidden className="h-3.5 w-3.5" />
                  {person.website
                    .replace(/^https?:\/\/(www\.)?/, "")
                    .replace(/\/$/, "")}
                </a>
              )}
            </p>
          )}
          <p className="mt-3 text-xs text-neutral-400 tabular-nums dark:text-zinc-500">
            {compact.format(person.engagement)} engagements on {person.posts}{" "}
            {person.posts === 1 ? "post" : "posts"} today
          </p>
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-medium text-neutral-500 dark:text-zinc-400">
            {topics.length === 1
              ? "Key player on"
              : "Key player on these topics"}
          </h4>
          <div className="mt-2 space-y-3">
            {topics.map(({ topic, rank }) => (
              <TopicCard
                key={topic.id}
                topic={topic}
                rank={rank}
                people={people}
                focus={person.username}
              />
            ))}
            {topics.length === 0 &&
              posts.map((post) => (
                <Post
                  key={post.id}
                  post={post}
                  person={people.get(post.author)}
                />
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A looping reel that drifts on its own and stops while `paused`, so the
 * row can be scrolled by hand (trackpad, wheel, or keyboard focus). It holds
 * two copies of its items and wraps at the halfway point. */
function useReel(paused: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const speed = 0.035; // px per ms
    let position = el.scrollLeft;
    let last = performance.now();
    let frame = 0;
    const wrap = () => {
      const half = el.scrollWidth / 2;
      if (half <= el.clientWidth) return;
      if (el.scrollLeft >= half) el.scrollLeft -= half;
      else if (el.scrollLeft <= 0) el.scrollLeft += half;
    };
    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 64);
      last = now;
      if (!pausedRef.current && !still.matches) {
        // Browsers round scrollLeft, so keep the exact position here and
        // only take the element's when someone has scrolled it by hand.
        if (Math.abs(el.scrollLeft - position) > 2) position = el.scrollLeft;
        position += elapsed * speed;
        const half = el.scrollWidth / 2;
        if (half > el.clientWidth && position >= half) position -= half;
        el.scrollLeft = position;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // A mouse wheel scrolls the reel sideways while the pointer is on it.
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("scroll", wrap, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", wrap);
    };
  }, []);
  return ref;
}

/** The day's X pulse as a compact banner: the headline, a ticker of topics,
 * and the selected topic's details beneath. */
export function PulseBanner({
  pulse,
  today,
  generating,
  people,
  briefingOpen,
  onToggleBriefing,
}: {
  pulse: XPulse;
  today: string;
  generating: boolean;
  people: Map<string, PulsePerson>;
  briefingOpen: boolean;
  onToggleBriefing: () => void;
}) {
  const detailId = useId();
  const [open, setOpen] = useState<string | null>(null);
  const [player, setPlayer] = useState<string | null>(null);
  const topics = pulse.topics;
  const index = topics.findIndex((t) => t.id === open);
  const topic = index >= 0 ? topics[index] : undefined;
  const selectedPlayer = player ? people.get(player) : undefined;
  const players = pulse.people.slice(0, 12);
  const stale = pulse.day !== today;

  useEffect(() => {
    if (!open && !player) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(null);
      setPlayer(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, player]);

  const select = (id: string) => {
    setPlayer(null);
    setOpen((current) => (current === id ? null : id));
  };
  const selectPlayer = (username: string) => {
    setOpen(null);
    setPlayer((current) => (current === username ? null : username));
  };
  const step = (by: number) =>
    setOpen(topics[(index + by + topics.length) % topics.length]!.id);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reel = useReel(hovered || focused || Boolean(open || player));

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3 px-5 pt-5 pb-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-2 font-medium text-neutral-900 dark:text-zinc-100">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-black">
                <XLogo className="h-4 w-4" />
              </span>
              Posts and news on X
              <span aria-hidden className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
            </span>
            <span aria-hidden className="text-neutral-300 dark:text-zinc-600">
              ·
            </span>
            <span>
              {stale ? dayLabel(pulse.day, today) : "Last 24 hours"} · updated{" "}
              {time(pulse.generatedAt)}
            </span>
            {stale && (
              <span className="text-neutral-400 dark:text-zinc-500">
                ·{" "}
                {generating
                  ? "today’s are generating"
                  : "today’s couldn’t be generated"}
              </span>
            )}
          </p>
          <p className="mt-2 max-w-4xl text-base leading-relaxed font-medium [text-wrap:balance] text-neutral-950 sm:text-[17px] dark:text-white">
            {pulse.headline}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleBriefing}
          aria-expanded={briefingOpen}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 shadow-xs outline-none transition-colors hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-neutral-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900 [&_svg]:h-4 [&_svg]:w-4"
        >
          {briefingOpen ? "Hide briefing" : "Full briefing"}
          <ChevronDown
            aria-hidden
            className={cn("transition-transform", briefingOpen && "rotate-180")}
          />
        </button>
      </div>

      {topics.length > 0 && (
        <div
          ref={reel}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          // Only keyboard focus holds the reel; a click shouldn't keep it
          // paused after the pointer leaves.
          onFocus={(event) =>
            setFocused(event.target.matches(":focus-visible"))
          }
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node))
              setFocused(false);
          }}
          className="relative overflow-x-auto overscroll-x-contain border-t border-neutral-200 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_2%,black_98%,transparent)] [&::-webkit-scrollbar]:hidden dark:border-zinc-800"
        >
          <div className="flex w-max">
            {[false, true].map((copy) => (
              <div
                key={String(copy)}
                aria-hidden={copy || undefined}
                className="flex"
              >
                {topics.map((t, i) => (
                  <TickerItem
                    key={t.id}
                    topic={t}
                    rank={i + 1}
                    people={people}
                    open={open === t.id}
                    hidden={copy}
                    controls={detailId}
                    onSelect={() => select(t.id)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {topic && (
        <Detail
          key={topic.id}
          id={detailId}
          topic={topic}
          rank={index + 1}
          total={topics.length}
          people={people}
          onStep={step}
          onClose={() => setOpen(null)}
        />
      )}

      {/* An open topic has its own voices; the general row would distract. */}
      {players.length > 0 && !topic && (
        <div className="border-t border-neutral-200 px-5 py-4 sm:px-6 dark:border-zinc-800">
          <h3 className="text-xs font-medium text-neutral-500 dark:text-zinc-400">Key players</h3>
          <ul className="-mx-1 mt-2.5 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
            {players.map((person) => (
              <PlayerCard
                key={person.id}
                person={person}
                open={player === person.username}
                controls={detailId}
                onSelect={() => selectPlayer(person.username)}
              />
            ))}
          </ul>
        </div>
      )}

      {selectedPlayer && (
        <PersonDetail
          key={selectedPlayer.id}
          id={detailId}
          person={selectedPlayer}
          topics={topics.flatMap((topic, i) =>
            selectedPlayer.topics.includes(topic.id)
              ? [{ topic, rank: i + 1 }]
              : [],
          )}
          posts={topics
            .flatMap((t) => t.posts)
            .filter(
              (post, i, all) =>
                post.author.toLowerCase() ===
                  selectedPlayer.username.toLowerCase() &&
                all.findIndex((p) => p.id === post.id) === i,
            )
            .slice(0, 2)}
          people={people}
          onClose={() => setPlayer(null)}
        />
      )}
    </div>
  );
}
