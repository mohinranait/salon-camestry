import 'server-only';
import { db } from '@/prisma/db';
import { slotsForDate } from '@/lib/booking';
import type { SiteSettings } from '@/lib/settings';

export async function availableSlots(settings: SiteSettings, date: string) {
  const offered = slotsForDate(settings.booking, date);
  if (offered.length === 0) return [];
  const booked = await db.orm.bookings.where({ date }).select('time', 'status').all();
  const taken = new Set(booked.filter((b) => b.status !== 'cancelled').map((b) => b.time));
  return offered.filter((t) => !taken.has(t));
}

/** True when the database refused a second active booking for one slot (`active_slot_unique` in the contract). */
export function isSlotTakenError(error: unknown) {
  for (let e = error; e instanceof Error; e = e.cause) {
    if ('code' in e && e.code === 11000) return true;
  }
  return false;
}
