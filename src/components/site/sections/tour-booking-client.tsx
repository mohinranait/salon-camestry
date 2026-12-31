'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { addDays, formatDate, formatTime, weekday } from '@/lib/booking';
import { cn } from '@/lib/utils';
import { readClientUtm } from '@/components/site/utm-tracker';
import { focusInvalidField, SelectField, SubmissionSuccessCard, TextAreaField, TextField } from '../form-fields';

type Window = { min: string; max: string };
type TourFieldKey = 'date' | 'time' | 'name' | 'email' | 'phone';
const TOUR_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function TourBookingClient({
  specialties,
  durationMinutes,
  successTitle,
  successMessage,
}: {
  specialties: string[];
  durationMinutes: number;
  successTitle: string;
  successMessage: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [window, setWindow] = useState<Window | null>(null);
  const [closed, setClosed] = useState<number[]>([]);
  const [blackout, setBlackout] = useState<string[]>([]);
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<string[] | null>(null);
  const [time, setTime] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<TourFieldKey, string>>>({});
  const daysScroller = useRef<HTMLDivElement>(null);

  function clearFieldError(key: TourFieldKey) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (error) setError('');
  }

  const chooseDate = useCallback((d: string) => {
    setDate(d);
    setSlots(null);
    setTime('');
    setError('');
    setFieldErrors((prev) => (prev.date ? { ...prev, date: undefined } : prev));
    fetch(`/api/bookings/availability?date=${d}`)
      .then((r) => r.json())
      .then((res) => setSlots(res.slots ?? []))
      .catch(() => setSlots([]));
  }, []);

  useEffect(() => {
    fetch('/api/bookings/availability')
      .then((r) => r.json())
      .then((d) => {
        const w = (d.window ?? null) as Window | null;
        const closedDays = (d.closedWeekdays ?? []) as number[];
        const blackoutDays = (d.blackoutDates ?? []) as string[];
        const first = (d.firstAvailable ?? null) as { date: string; slots: string[] } | null;
        setWindow(w);
        setClosed(closedDays);
        setBlackout(blackoutDays);
        if (first) {
          setDate(first.date);
          setSlots(first.slots);
        } else if (w) {
          for (let day = w.min; day <= w.max; day = addDays(day, 1)) {
            if (!closedDays.includes(weekday(day)) && !blackoutDays.includes(day)) {
              chooseDate(day);
              break;
            }
          }
        }
      })
      .catch(() => setError('Could not load availability. Please refresh.'));
  }, [chooseDate]);

  const days = useMemo(() => {
    if (!window) return [];
    const list: string[] = [];
    for (let d = window.min; d <= window.max; d = addDays(d, 1)) {
      if (!closed.includes(weekday(d)) && !blackout.includes(d)) list.push(d);
    }
    return list;
  }, [window, closed, blackout]);

  function scrollDays(dir: -1 | 1) {
    daysScroller.current?.scrollBy({ left: dir * 260, behavior: 'smooth' });
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const entries = Object.fromEntries(new FormData(e.currentTarget).entries());
    const errors: Partial<Record<TourFieldKey, string>> = {};
    if (!date) errors.date = 'Please choose a tour day in Step 1.';
    if (!time) errors.time = 'Please choose an available time slot in Step 2.';
    if (String(entries.name ?? '').trim().length < 2) errors.name = 'Please enter your full name.';
    if (!TOUR_EMAIL_RE.test(String(entries.email ?? '').trim())) errors.email = 'Please enter a valid email address.';
    if (String(entries.phone ?? '').trim().length < 7) errors.phone = 'Please enter a valid phone number.';

    const firstInvalid = (['date', 'time', 'name', 'email', 'phone'] as TourFieldKey[]).find((k) => errors[k]);
    if (firstInvalid) {
      setFieldErrors(errors);
      setError(errors[firstInvalid] ?? 'Please complete the highlighted fields above.');
      requestAnimationFrame(() => focusInvalidField(formRef.current, firstInvalid));
      return;
    }

    setFieldErrors({});
    setState('sending');
    const payload = { ...entries, date, time, attribution: readClientUtm() };
    try {
      const res = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Something went wrong.');
      setSubmittedEmail(String(entries.email ?? '').trim());
      setState('done');
      toast.success('Tour request received! Check your email for confirmation.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setState('idle');
      // The chosen slot may have just been taken; reload what is still open.
      fetch(`/api/bookings/availability?date=${date}`)
        .then((r) => r.json())
        .then((d) => setSlots(d.slots ?? []))
        .catch(() => undefined);
    }
  }

  if (state === 'done') {
    return (
      <SubmissionSuccessCard
        title={successTitle || 'Your tour is requested.'}
        message={successMessage}
        email={submittedEmail}
        emailHint="Please check your inbox (and spam folder) for your tour request details."
        details={[
          { label: 'Tour date', value: formatDate(date) },
          { label: 'Time slot', value: formatTime(time) },
        ]}
        action={{ label: 'Explore the suites', href: '/suites' }}
      />
    );
  }

  const shortDay = date ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-8" noValidate>
      {/* Live step overview bar so visitors always see the full booking flow */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className={cn('inline-flex items-center gap-1.5 font-medium', date ? 'text-sc-gold' : 'opacity-70')}>
            <CalendarDays className="size-3.5" />
            {shortDay || '1. Pick a day'}
          </span>
          <span className="opacity-25">/</span>
          <span className={cn('inline-flex items-center gap-1.5 font-medium', time ? 'text-sc-gold' : 'opacity-70')}>
            <Clock className="size-3.5" />
            {time ? formatTime(time) : '2. Pick a time'}
          </span>
        </div>
        <span className="text-[10px] font-semibold tracking-[0.2em] uppercase opacity-55">
          {durationMinutes} min walkthrough
        </span>
      </div>

      {/* Step 1: Day picker */}
      <div data-field="date" className="scroll-mt-28">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-sc-gold">1 · Choose a day</p>
          {days.length > 4 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollDays(-1)}
                aria-label="Earlier days"
                className="flex size-7 items-center justify-center rounded-full border border-current/20 transition-colors hover:border-sc-gold hover:text-sc-gold"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => scrollDays(1)}
                aria-label="Later days"
                className="flex size-7 items-center justify-center rounded-full border border-current/20 transition-colors hover:border-sc-gold hover:text-sc-gold"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>
        {!window ? (
          <div className="flex gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-[78px] w-16 shrink-0 animate-pulse rounded-2xl border border-current/10 bg-current/5" />
            ))}
          </div>
        ) : days.length === 0 ? (
          <p className="text-sm opacity-70">No tour days are open right now. Please check back soon.</p>
        ) : (
          <div ref={daysScroller} className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {days.map((d) => {
              const dt = new Date(`${d}T12:00:00Z`);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => chooseDate(d)}
                  aria-pressed={date === d}
                  className={cn(
                    'flex w-16 shrink-0 flex-col items-center rounded-2xl border py-3 transition-colors',
                    date === d
                      ? 'border-sc-gold bg-sc-gold text-sc-black'
                      : fieldErrors.date
                        ? 'border-red-500/70 hover:border-sc-gold'
                        : 'border-current/20 hover:border-sc-gold',
                  )}
                >
                  <span className="text-[10px] font-semibold tracking-[0.2em] uppercase opacity-75">{dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</span>
                  <span className="font-display text-2xl">{dt.getUTCDate()}</span>
                  <span className="text-[10px] uppercase opacity-75">{dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })}</span>
                </button>
              );
            })}
          </div>
        )}
        {fieldErrors.date && (
          <p className="mt-2 text-xs font-medium text-red-500" role="alert">
            {fieldErrors.date}
          </p>
        )}
      </div>

      {/* Step 2: Time picker (always visible) */}
      <div data-field="time" className="scroll-mt-28">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-sc-gold">
            2 · Choose a time {shortDay && <span className="text-current/60">· {shortDay}</span>}
          </p>
          {time && (
            <span className="text-[11px] font-medium text-sc-gold">Selected: {formatTime(time)}</span>
          )}
        </div>
        {!date ? (
          <p className="rounded-xl border border-dashed border-current/20 px-4 py-3 text-sm opacity-65">
            Select a day above to see open {durationMinutes}-minute tour times.
          </p>
        ) : slots === null ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-full border border-current/10 bg-current/5" />
            ))}
          </div>
        ) : slots.length === 0 ? (
          <p className="rounded-xl border border-dashed border-current/20 px-4 py-3 text-sm opacity-75">
            This day is fully booked. Choose another day above.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {slots.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTime(t);
                  clearFieldError('time');
                }}
                aria-pressed={time === t}
                className={cn(
                  'rounded-full border py-2.5 text-sm font-medium transition-colors',
                  time === t
                    ? 'border-sc-gold bg-sc-gold text-sc-black'
                    : fieldErrors.time
                      ? 'border-red-500/70 hover:border-sc-gold'
                      : 'border-current/20 hover:border-sc-gold',
                )}
              >
                {formatTime(t)}
              </button>
            ))}
          </div>
        )}
        {fieldErrors.time && (
          <p className="mt-2 text-xs font-medium text-red-500" role="alert">
            {fieldErrors.time}
          </p>
        )}
      </div>

      {/* Step 3: Contact details (always visible so the form feels complete on first load) */}
      <div className="space-y-7 border-t border-current/10 pt-7">
        <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-sc-gold">3 · Your details</p>
        <div className="grid gap-7 sm:grid-cols-2">
          <TextField
            label="Full name"
            name="name"
            autoComplete="name"
            required
            className="sm:col-span-2"
            error={fieldErrors.name}
            onChange={() => clearFieldError('name')}
          />
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            error={fieldErrors.email}
            onChange={() => clearFieldError('email')}
          />
          <TextField
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            error={fieldErrors.phone}
            onChange={() => clearFieldError('phone')}
          />
        </div>
        <SelectField label="Specialty / license type" name="specialty" options={specialties} />
        <TextAreaField label="Anything we should prepare? (optional)" name="notes" rows={3} />
        <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      </div>

      {error && <p className="border-l-2 border-red-500 pl-3 text-sm text-red-500" role="alert">{error}</p>}

      <button
        type="submit"
        disabled={state === 'sending'}
        className={cn(
          'inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-8 text-[13px] font-semibold tracking-[0.16em] uppercase transition-colors disabled:opacity-70 sm:w-auto',
          date && time
            ? 'bg-sc-gold text-sc-black hover:bg-sc-gold-light'
            : 'border border-sc-gold/50 bg-sc-gold/15 text-current hover:border-sc-gold hover:bg-sc-gold/25',
        )}
      >
        {state === 'sending' && <Loader2 className="size-4 animate-spin" />}
        {date && time
          ? `Request ${formatTime(time)} on ${new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`
          : 'Choose a time above & request tour'}
        {state !== 'sending' && <ArrowUpRight className="size-4" />}
      </button>
    </form>
  );
}
