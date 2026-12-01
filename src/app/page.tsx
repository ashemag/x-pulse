import { XPulseSection } from "@/components/x-pulse/XPulseSection";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">X Pulse</h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-zinc-400">
          What&rsquo;s moving on X today across AI, frontier tech, robotics, life sciences and national security.
        </p>
      </header>
      <XPulseSection />
    </main>
  );
}
