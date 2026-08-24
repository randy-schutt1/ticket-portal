/**
 * BUSINESS HOURS, NOT WALL-CLOCK.
 *
 * A ticket filed Friday at 16:00 and closed Monday at 09:00 took two business
 * hours, not sixty-five. Measuring non-urgent SLAs in elapsed time makes every
 * compliance number wrong in the same direction, and it is the first thing an
 * experienced reviewer checks.
 *
 * Blocker and Critical are the exception: they are measured in calendar hours,
 * because an outage doesn't wait for Monday.
 */

import type { Priority } from "./types";

const DAY_START_H = 8; // 08:00
const DAY_END_H = 17; // 17:00
const HOURS_PER_DAY = DAY_END_H - DAY_START_H;

const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;

/** Clamp a moment into the working window, moving forward to the next open hour. */
function nextOpen(d: Date): Date {
  const out = new Date(d);
  for (let guard = 0; guard < 14; guard++) {
    if (isWeekend(out)) {
      out.setUTCDate(out.getUTCDate() + 1);
      out.setUTCHours(DAY_START_H, 0, 0, 0);
      continue;
    }
    if (out.getUTCHours() < DAY_START_H) {
      out.setUTCHours(DAY_START_H, 0, 0, 0);
      return out;
    }
    if (out.getUTCHours() >= DAY_END_H) {
      out.setUTCDate(out.getUTCDate() + 1);
      out.setUTCHours(DAY_START_H, 0, 0, 0);
      continue;
    }
    return out;
  }
  return out;
}

/** Business hours elapsed between two instants. */
export function businessHoursBetween(startIso: string, endIso: string): number {
  let cursor = nextOpen(new Date(startIso));
  const end = new Date(endIso);
  if (end <= cursor) return 0;

  let hours = 0;
  for (let guard = 0; guard < 3000; guard++) {
    const closeOfDay = new Date(cursor);
    closeOfDay.setUTCHours(DAY_END_H, 0, 0, 0);

    if (end <= closeOfDay) {
      hours += (end.getTime() - cursor.getTime()) / 3_600_000;
      return round2(hours);
    }
    hours += (closeOfDay.getTime() - cursor.getTime()) / 3_600_000;
    cursor = nextOpen(new Date(closeOfDay.getTime() + 60_000));
    if (cursor >= end) return round2(hours);
  }
  return round2(hours);
}

/** The inverse — used by the generator to place a resolution N business hours out. */
export function addBusinessHours(startIso: string, hours: number): string {
  let cursor = nextOpen(new Date(startIso));
  let remaining = hours;
  for (let guard = 0; guard < 3000 && remaining > 0; guard++) {
    const closeOfDay = new Date(cursor);
    closeOfDay.setUTCHours(DAY_END_H, 0, 0, 0);
    const available = (closeOfDay.getTime() - cursor.getTime()) / 3_600_000;
    if (remaining <= available) {
      return new Date(cursor.getTime() + remaining * 3_600_000).toISOString();
    }
    remaining -= available;
    cursor = nextOpen(new Date(closeOfDay.getTime() + 60_000));
  }
  return cursor.toISOString();
}

export function calendarHoursBetween(startIso: string, endIso: string): number {
  return round2((new Date(endIso).getTime() - new Date(startIso).getTime()) / 3_600_000);
}

/** Blocker and Critical use calendar hours; everything else uses business hours. */
export function usesCalendarHours(priority: Priority): boolean {
  return priority === "Blocker" || priority === "Critical";
}

export function resolutionHours(priority: Priority, startIso: string, endIso: string): number {
  return usesCalendarHours(priority)
    ? calendarHoursBetween(startIso, endIso)
    : businessHoursBetween(startIso, endIso);
}

export const BUSINESS_HOURS_PER_DAY = HOURS_PER_DAY;

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
