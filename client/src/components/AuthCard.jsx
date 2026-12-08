'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { authClient } from '@/lib/auth-client';

export default function AuthCard({ mode }) {
  const isRegister = mode === 'register';
  const router = useRouter();
  const { data: session, isPending: checkingSession } = authClient.useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const googleConfigured = Boolean(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID &&
      !process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID.includes('your_google_oauth_client')
  );

  useEffect(() => {
    if (session) router.replace('/');
  }, [router, session]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (isRegister && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = isRegister
        ? await authClient.signUp.email({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            callbackURL: window.location.origin,
          })
        : await authClient.signIn.email({
            email: email.trim().toLowerCase(),
            password,
            callbackURL: window.location.origin,
          });

      if (result.error) {
        const invalidCredentials =
          result.error.code === 'INVALID_EMAIL_OR_PASSWORD' || result.error.status === 401;
        setError(
          invalidCredentials && !isRegister
            ? 'Email or password not recognized. If this is your first time here, create an account below.'
            : result.error.message || 'Authentication failed. Please try again.'
        );
        return;
      }

      router.replace('/');
    } catch (requestError) {
      setError(
        requestError instanceof TypeError
          ? 'Unable to reach the sign-in service. Check that the API is running, then try again.'
          : requestError.message || 'Unable to reach the authentication service.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: window.location.origin,
      });
      if (result.error) {
        setError(result.error.message || 'Google sign-in could not be started.');
        setSubmitting(false);
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to start Google sign-in.');
      setSubmitting(false);
    }
  };

  if (checkingSession || session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090d16] text-cyan-300">
        <LoaderCircle className="h-6 w-6 animate-spin" aria-label="Checking session" />
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-y-auto bg-[#090d16] px-4 py-10 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(8,145,178,0.16),transparent_58%)]" />
      <div className="relative w-full max-w-md">
        <div className="mb-7 flex items-center justify-center gap-3">
          <Image
            src="/rescue-route-navigation-emblem.webp"
            alt="Rescue Route logo"
            width={80}
            height={66}
            priority
            className="h-14 w-[68px] object-contain"
          />
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-white">Rescue Route</p>
            <p className="text-xs text-slate-500">Emergency response command</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-800 bg-[#0b1120]/95 p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="mb-6">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
              Secure access
            </p>
            <h1 className="text-2xl font-bold text-white">
              {isRegister ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {isRegister
                ? 'Register to access the live emergency response dashboard.'
                : 'Sign in to continue to the response dashboard.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Full name</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                  placeholder="Your name"
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Email address</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                placeholder="you@example.com"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Password</span>
              <input
                type="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                placeholder="At least 8 characters"
              />
            </label>

            {isRegister && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Confirm password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  maxLength={128}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                  placeholder="Re-enter your password"
                />
              </label>
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-800" />
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">or</span>
            <span className="h-px flex-1 bg-slate-800" />
          </div>

          {googleConfigured ? (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 disabled:opacity-60"
            >
              <GoogleMark />
              Continue with Google
            </button>
          ) : (
            <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-center text-xs text-slate-500">
              Google sign-in becomes available after its OAuth credentials are configured.
            </p>
          )}

          <p className="mt-6 text-center text-sm text-slate-400">
            {isRegister ? 'Already have an account?' : 'First time here? Create an account to continue.'}{' '}
            <Link
              href={isRegister ? '/sign-in' : '/register'}
              className="font-semibold text-cyan-300 hover:text-cyan-200"
            >
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </section>

        <p className="mt-5 text-center text-[10px] text-slate-600">
          Account access is protected by secure, server-managed sessions.
        </p>
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.09-1.92 3.27-4.75 3.27-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.15a11 11 0 0 0 0 9.9l3.69-2.84Z" />
      <path fill="#EA4335" d="M12 4.36c1.62 0 3.07.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0A11 11 0 0 0 2.15 7.05l3.69 2.84c.87-2.6 3.3-5.53 6.16-5.53Z" />
    </svg>
  );
}
