import { NextResponse } from 'next/server';
import { getRawSettings } from '@/lib/server/data';
import { availableSlots } from '@/lib/server/bookings';
import { addDays, slotsForDate, studioNow } from '@/lib/booking';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get('date') ?? '';
  const settings = await getRawSettings();
  const today = studioNow().date;
  const max = addDays(today, settings.booking.maxDaysAhead);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    // Skip today (or early days) when minimum notice already blocks every slot.
    let firstOffered = today;
    while (firstOffered <= max && slotsForDate(settings.booking, firstOffered).length === 0) {
      firstOffered = addDays(firstOffered, 1);
    }
    let firstAvailable: { date: string; slots: string[] } | null = null;
    for (let d = firstOffered; d <= max; d = addDays(d, 1)) {
      if (slotsForDate(settings.booking, d).length === 0) continue;
      const slots = await availableSlots(settings, d);
      if (slots.length > 0) {
        firstAvailable = { date: d, slots };
        break;
      }
    }
    return NextResponse.json({
      slots: [],
      window: { min: firstOffered <= max ? firstOffered : today, max },
      closedWeekdays: closedWeekdays(settings),
      blackoutDates: settings.booking.blackoutDates,
      firstAvailable,
    });
  }
  return NextResponse.json({ slots: await availableSlots(settings, date), window: { min: today, max } });
}

function closedWeekdays(settings: Awaited<ReturnType<typeof getRawSettings>>) {
  return settings.booking.weekly.filter((w) => w.times.length === 0).map((w) => w.day);
}
