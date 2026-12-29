import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { daysBetween, today } from "@/convex/lib/dates";

export type Availability = FunctionReturnType<typeof api.tools.listMine>[number]["availability"];

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const shortDayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const relativeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatRange(startDate: string, endDate: string): string {
  return dayFormat.formatRange(new Date(startDate), new Date(endDate));
}

export function formatShortDay(day: string): string {
  return shortDayFormat.format(new Date(day));
}

export function countDays(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

/** What the tag on an empty panel says. A tool that is in has no tag. */
export function availabilityTag(availability: Availability): string | undefined {
  if (availability.state === "available") return undefined;
  if (availability.state === "overdue") return "Not back yet";
  return `Out until ${formatShortDay(availability.until)}`;
}

export function overdueText(endDate: string): string {
  return `${countDays(daysBetween(endDate, today()))} overdue, was due back ${formatShortDay(endDate)}`;
}

export function timeAgo(timestamp: number, now = Date.now()): string {
  const age = timestamp - now;
  if (age > -MINUTE) return "just now";
  if (age > -HOUR) return relativeFormat.format(Math.round(age / MINUTE), "minute");
  if (age > -DAY) return relativeFormat.format(Math.round(age / HOUR), "hour");
  return relativeFormat.format(Math.round(age / DAY), "day");
}
