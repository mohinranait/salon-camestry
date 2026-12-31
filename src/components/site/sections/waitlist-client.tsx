'use client';

import { useRef, useState } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { readClientUtm } from '@/components/site/utm-tracker';
import { ChoiceField, focusInvalidField, SelectField, SubmissionSuccessCard, TextAreaField, TextField } from '../form-fields';

type Options = { specialties: string[]; suiteSizes: string[]; suiteTypes: string[]; moveInOptions: string[] };
type FieldKey = 'name' | 'phone' | 'email' | 'specialty' | 'suiteSize' | 'suiteType' | 'moveIn';
const FIELD_ORDER: FieldKey[] = ['name', 'phone', 'email', 'specialty', 'suiteSize', 'suiteType', 'moveIn'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type SubmittedInfo = { email: string; specialty: string; suitePreference: string; moveIn: string };

export function WaitlistForm({ options, submitLabel, successTitle, successMessage }: { options: Options; submitLabel: string; successTitle: string; successMessage: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [submitted, setSubmitted] = useState<SubmittedInfo | null>(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [suiteSize, setSuiteSize] = useState('');
  const [suiteType, setSuiteType] = useState('');

  function clearFieldError(key: FieldKey) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (error) setError('');
  }

  function validate(values: Record<string, FormDataEntryValue>) {
    const errors: Partial<Record<FieldKey, string>> = {};
    const str = (k: FieldKey) => String(values[k] ?? '').trim();

    if (str('name').length < 2) errors.name = 'Please enter your full name (at least 2 characters).';
    if (str('phone').length < 7) errors.phone = 'Please enter a valid phone number.';
    if (!EMAIL_RE.test(str('email'))) errors.email = 'Please enter a valid email address.';
    if (!str('specialty')) errors.specialty = 'Please select your specialty / license type.';
    if (!suiteSize) errors.suiteSize = 'Please choose a preferred suite size.';
    if (!suiteType) errors.suiteType = 'Please choose wet or dry.';
    if (!str('moveIn')) errors.moveIn = 'Please select a target move-in timeframe.';

    return errors;
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const formData = new FormData(e.currentTarget);
    const entries = Object.fromEntries(formData.entries());
    const errors = validate(entries);
    const firstInvalid = FIELD_ORDER.find((k) => errors[k]);
    if (firstInvalid) {
      setFieldErrors(errors);
      setError('Please complete the highlighted fields above.');
      requestAnimationFrame(() => focusInvalidField(formRef.current, firstInvalid));
      return;
    }

    setFieldErrors({});
    const payload = { ...entries, attribution: readClientUtm() };
    setState('sending');
    try {
      const res = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
      setSubmitted({
        email: String(entries.email ?? '').trim(),
        specialty: String(entries.specialty ?? '').trim(),
        suitePreference: `${suiteSize} · ${suiteType}`,
        moveIn: String(entries.moveIn ?? '').trim(),
      });
      setState('done');
      toast.success("You're on the VIP waitlist! Check your email for confirmation.");
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setState('idle');
    }
  }

  if (state === 'done') {
    return (
      <SubmissionSuccessCard
        title={successTitle || "You're on the list."}
        message={successMessage}
        email={submitted?.email}
        emailHint="Please check your inbox (and spam folder) for your VIP welcome email."
        details={
          submitted
            ? [
                { label: 'Specialty', value: submitted.specialty },
                { label: 'Suite preference', value: submitted.suitePreference },
                { label: 'Target move-in', value: submitted.moveIn },
              ]
            : []
        }
        action={{ label: 'Explore the suites', href: '/suites' }}
      />
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-7" noValidate>
      <div className="grid gap-7 sm:grid-cols-2">
        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          className="sm:col-span-2"
          error={fieldErrors.name}
          onChange={() => clearFieldError('name')}
        />
        <TextField
          label="Phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          minLength={7}
          error={fieldErrors.phone}
          onChange={() => clearFieldError('phone')}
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
      </div>
      <SelectField
        label="Specialty / license type"
        name="specialty"
        options={options.specialties}
        required
        error={fieldErrors.specialty}
        onChange={() => clearFieldError('specialty')}
      />
      <div className="grid gap-7 sm:grid-cols-2">
        <ChoiceField
          label="Preferred suite size"
          name="suiteSize"
          options={options.suiteSizes}
          value={suiteSize}
          error={fieldErrors.suiteSize}
          onChange={(v) => {
            setSuiteSize(v);
            clearFieldError('suiteSize');
          }}
        />
        <ChoiceField
          label="Wet or dry"
          name="suiteType"
          options={options.suiteTypes}
          value={suiteType}
          error={fieldErrors.suiteType}
          onChange={(v) => {
            setSuiteType(v);
            clearFieldError('suiteType');
          }}
        />
      </div>
      <SelectField
        label="Target move-in"
        name="moveIn"
        options={options.moveInOptions}
        required
        error={fieldErrors.moveIn}
        onChange={() => clearFieldError('moveIn')}
      />
      <TextAreaField label="Anything we should know? (optional)" name="message" rows={3} />
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {error && <p className="border-l-2 border-red-500 pl-3 text-sm text-red-500" role="alert">{error}</p>}
      <button
        type="submit"
        disabled={state === 'sending'}
        className="group inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-sc-gold px-8 text-[13px] font-semibold tracking-[0.16em] text-sc-black uppercase transition-colors hover:bg-sc-gold-light disabled:opacity-70 sm:w-auto"
      >
        {state === 'sending' ? <Loader2 className="size-4 animate-spin" /> : null}
        {submitLabel || 'Join the Founding Member List'}
        {state !== 'sending' && <ArrowUpRight className="size-4" />}
      </button>
      <p className="text-xs opacity-50">We&apos;ll only use your details to share Shear Chemistry leasing news. No spam, ever.</p>
    </form>
  );
}
