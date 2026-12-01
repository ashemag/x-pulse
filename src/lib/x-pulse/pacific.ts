/** The Pacific calendar day (YYYY-MM-DD) at a moment. */
export function pacificDay(now: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(now));
}
