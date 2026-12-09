import Link from 'next/link';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArrowLeft, HardHat, ImageIcon, LayoutTemplate, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { getSession } from '@/lib/server/auth';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in · Shear Chemistry Admin', robots: { index: false } };

const FEATURES = [
  { icon: LayoutTemplate, label: 'Pages & sections' },
  { icon: HardHat, label: 'Build-out journal' },
  { icon: Users, label: 'VIP waitlist' },
  { icon: ImageIcon, label: 'Media library' },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = next?.startsWith('/admin') ? next : '/admin';
  // getSession also checks the account still exists, so a stale cookie lands here instead of looping.
  if (await getSession()) redirect(target);
  return (
    <main className="grid min-h-screen bg-[#0d0d0d] lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_15%,rgba(198,161,91,0.38),transparent_55%),radial-gradient(circle_at_85%_95%,rgba(198,161,91,0.2),transparent_50%)]" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#c6a15b_1px,transparent_1px),linear-gradient(90deg,#c6a15b_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        />
        <div className="relative flex h-full flex-col justify-between p-12 text-[#faf7f1] xl:p-16">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl border border-[#c6a15b]/40 bg-[#c6a15b]/10 text-[#c6a15b]">
              <Sparkles className="size-5" />
            </span>
            <span className="text-xs tracking-[0.4em] text-[#c6a15b] uppercase">Salon Suites · Atlanta</span>
          </div>

          <div className="space-y-10">
            <div>
              <p className="font-display text-7xl leading-[0.95] xl:text-8xl">
                Shear
                <br />
                <em className="text-[#c6a15b]">Chemistry</em>
              </p>
              <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/60">
                Your studio, one dashboard. Keep the website, build-out journal and founding member waitlist up to date from anywhere.
              </p>
            </div>
            <ul className="grid max-w-md grid-cols-2 gap-3">
              {FEATURES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white/80 backdrop-blur">
                  <Icon className="size-4 shrink-0 text-[#c6a15b]" />
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <span className="text-xs text-white/40">1341 Moreland Avenue, Suite 201</span>
        </div>
      </section>

      {/* Sign-in panel */}
      <section className="flex flex-col bg-background lg:rounded-l-[2rem]">
        <div className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
          <div className="w-full max-w-sm space-y-8">
            <div className="space-y-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-[#0d0d0d] text-[#c6a15b] shadow-lg shadow-black/10">
                <Sparkles className="size-6" />
              </span>
              <div className="space-y-1.5">
                <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
                <p className="text-sm text-muted-foreground">Sign in to manage the Shear Chemistry website.</p>
              </div>
            </div>
            <LoginForm next={target} />
            <p className="text-center text-xs text-muted-foreground">
              Forgot your password? Ask another admin to reset it from <span className="font-medium text-foreground">Admin users</span>.
            </p>
          </div>
        </div>
        <footer className="flex items-center justify-between gap-4 border-t px-6 py-4 text-xs text-muted-foreground sm:px-10">
          <Link href="/" className="inline-flex items-center gap-1.5 transition hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Back to website
          </Link>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" /> Secure admin area
          </span>
        </footer>
      </section>
    </main>
  );
}
