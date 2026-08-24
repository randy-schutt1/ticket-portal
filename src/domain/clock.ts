/**
 * "Today" is pinned to the value the generator stamped into the fixture, so a
 * demo never drifts stale between the day it was generated and the day someone
 * opens it. A dataset that silently ages is worse than one that is honestly a
 * snapshot — every overdue badge and age bucket would slowly become a lie.
 */
import fixture from "@/data/tickets.json";

export const TODAY_ISO: string = fixture.pinned_today;

export const todayDate = () => new Date(TODAY_ISO);

const DISPLAY = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const DISPLAY_TIME = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

/** Format for humans. Always carry the ISO twin for sorting. */
export function displayDate(iso: string | null): string | null {
  return iso ? DISPLAY.format(new Date(iso)) : null;
}

export function displayDateTime(iso: string | null): string | null {
  return iso ? DISPLAY_TIME.format(new Date(iso)) : null;
}

export function daysBetween(aIso: string, bIso: string): number {
  return Math.floor(
    (new Date(bIso).getTime() - new Date(aIso).getTime()) / 86_400_000,
  );
}

/** Age in days as of the pinned today. */
export function ageDays(createdIso: string): number {
  return Math.max(0, daysBetween(createdIso, TODAY_ISO));
}

export function relativeAge(createdIso: string): string {
  const d = ageDays(createdIso);
  if (d === 0) return "today";
  if (d === 1) return "1 day";
  if (d < 60) return `${d} days`;
  return `${Math.round(d / 30)} months`;
}
