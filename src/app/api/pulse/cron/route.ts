import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { pulseDeps, runPulse } from "@/lib/x-pulse/http";
import { pacificDay } from "@/lib/x-pulse/pacific";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(`Bearer ${secret || ""}`);
  const actual = Buffer.from(request.headers.get("authorization") || "");
  return !!secret && expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Optional morning run so the page is ready before the first visit. Add a
 * Vercel cron for /api/pulse/cron to use it (see the README); it needs
 * CRON_SECRET. Only production generates. */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return new NextResponse(null, { status: 401 });
  const headers = { "Cache-Control": "private, no-store" };
  if (process.env.VERCEL_ENV !== "production")
    return NextResponse.json({ status: "not_production" }, { headers });
  const day = pacificDay(Date.now());
  try {
    const status = await runPulse(pulseDeps(), day);
    return NextResponse.json({ status, day }, { headers });
  } catch {
    return NextResponse.json({ error: "X pulse generation failed.", day }, { status: 503, headers });
  }
}
