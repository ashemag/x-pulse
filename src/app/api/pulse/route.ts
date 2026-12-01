import { pulseDeps, readPulse } from "@/lib/x-pulse/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The first visit of the day generates its pulse after responding.
export const maxDuration = 300;

/** Today's pulse, or the latest earlier one while today's generates. The
 * first request of each Pacific day starts that day's single generation. */
export async function GET() {
  return readPulse(pulseDeps());
}
