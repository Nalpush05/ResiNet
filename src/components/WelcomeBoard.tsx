import React, { useEffect, useRef, useState } from 'react';
import { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import {
  ArrowRight,
  Building2,
  CreditCard,
  Lock,
  Mail,
  Milk,
  Phone,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  createRecaptchaVerifier,
  sendPhoneOtp,
  signInWithGoogleSSO,
} from '../lib/firebase';
import { RESINET_IMAGES } from '../lib/seedData';
import { AuthMethod, UserRoleView } from '../types/resinet';

interface WelcomeBoardProps {
  selectedRoleIntent: UserRoleView;
  onSelectRoleIntent: (role: UserRoleView) => void;
}

export const WelcomeBoard: React.FC<WelcomeBoardProps> = ({
  selectedRoleIntent,
  onSelectRoleIntent,
}) => {
  const [authMethod, setAuthMethod] = useState<AuthMethod>('google');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [phoneSetupGuide, setPhoneSetupGuide] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const loginPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore cleanup error
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  const scrollToLogin = () => {
    loginPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setPhoneSetupGuide(false);
    setIsSubmitting(true);
    try {
      await signInWithGoogleSSO();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setPhoneSetupGuide(false);

    const sanitized = phoneDigits.replace(/\D/g, '');
    if (sanitized.length < 8 || sanitized.length > 13) {
      setAuthError('Enter a valid 10-digit mobile number.');
      return;
    }

    const fullNumber = `${countryCode}${sanitized}`;
    setIsSubmitting(true);
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = createRecaptchaVerifier('resinet-recaptcha-container');
      }
      const result = await sendPhoneOtp(fullNumber, recaptchaRef.current);
      setConfirmationResult(result);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : 'Failed to send OTP.';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found' ||
        msg.includes('operation-not-allowed')
      ) {
        setPhoneSetupGuide(true);
        setAuthError(
          'Phone OTP provider is not yet enabled in Firebase Console for this project. Enable it below or sign in immediately with Google SSO.'
        );
      } else {
        setAuthError(msg);
      }
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setAuthError(null);

    if (otpCode.trim().length !== 6) {
      setAuthError('Enter the 6-digit verification code sent to your phone.');
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmationResult.confirm(otpCode.trim());
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Invalid or expired OTP code. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            RESINET
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#welcome-overview"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#daily-supply"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Daily Supply
            </a>
            <a
              href="#guard-sos"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Guard SOS
            </a>
            <a
              href="#flat-marketplace"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Marketplace
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={scrollToLogin}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Welcome Board Hero + Role-Based Login Split */}
        <section
          id="welcome-overview"
          className="max-w-7xl mx-auto px-6 pt-10 pb-12 lg:pt-14 lg:pb-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Column: Welcome Board & Role-Based Login */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-700 mb-3">
                  Oakwood Residences · Privacy-First Society Portal
                </p>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] mb-4">
                  One calm welcome board for every flat, gate, and daily doorstep delivery.
                </h1>
                <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
                  Track daily milk, newspapers, and groceries, settle flat maintenance dues, list or
                  buy flats directly within your society, and route instant SOS alerts straight to
                  your nearest on-duty guard.
                </p>
              </div>

              {/* Role-Based Access & Sign In Card */}
              <div
                ref={loginPanelRef}
                className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-100">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      Sign in to RESINET
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Choose your society role and preferred verification method
                    </p>
                  </div>

                  {/* Role-Based Access Selector */}
                  <div
                    role="group"
                    aria-label="Account role selection"
                    className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectRoleIntent('resident')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedRoleIntent === 'resident'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Resident
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectRoleIntent('admin')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedRoleIntent === 'admin'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Society Admin
                    </button>
                  </div>
                </div>

                {/* Auth Method Tabs */}
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('google');
                      setAuthError(null);
                      setPhoneSetupGuide(false);
                    }}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      authMethod === 'google'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Google SSO Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('phone');
                      setAuthError(null);
                    }}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      authMethod === 'phone'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Phone Number OTP
                  </button>
                </div>

                {authError && (
                  <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                    <p className="font-medium">{authError}</p>
                    {phoneSetupGuide && (
                      <ol className="mt-2 list-decimal list-inside space-y-1 text-red-700">
                        <li>
                          Open Firebase Console for project{' '}
                          <span className="font-mono font-medium">{FIREBASE_PROJECT_ID}</span>.
                        </li>
                        <li>Go to Authentication → Sign-in method → Add new provider → Phone.</li>
                        <li>Toggle Enable and save, or use Google SSO Email above immediately.</li>
                      </ol>
                    )}
                  </div>
                )}

                {authMethod === 'google' ? (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {selectedRoleIntent === 'admin'
                        ? 'Sign in with your verified committee Google account to manage tower billing, supply vendors, notices, and guard dispatch.'
                        : 'Sign in with your Google email to access your flat dashboard, daily supplies, dues, and anonymous resident chat.'}
                    </p>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleLogin}
                      className="w-full flex items-center justify-center gap-2.5 px-4 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Mail className="w-4 h-4" />
                      {isSubmitting
                        ? 'Connecting Google SSO...'
                        : `Continue with Google (${selectedRoleIntent === 'admin' ? 'Admin' : 'Resident'})`}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {!confirmationResult ? (
                      <form onSubmit={handleSendOtp} className="space-y-3">
                        <label className="block text-xs font-medium text-slate-700">
                          Mobile Number for SMS OTP
                        </label>
                        <div className="flex gap-2">
                          <select
                            aria-label="Country dial code"
                            value={countryCode}
                            onChange={(e) => setCountryCode(e.target.value)}
                            className="px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono"
                          >
                            <option value="+91">+91</option>
                            <option value="+1">+1</option>
                            <option value="+44">+44</option>
                            <option value="+65">+65</option>
                            <option value="+971">+971</option>
                          </select>
                          <input
                            type="tel"
                            required
                            value={phoneDigits}
                            onChange={(e) => setPhoneDigits(e.target.value)}
                            placeholder="98765 43210"
                            className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <Phone className="w-4 h-4" />
                          {isSubmitting ? 'Sending OTP...' : 'Send 6-Digit OTP'}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} className="space-y-3">
                        <div className="flex items-center justify-between text-xs text-slate-600">
                          <span>
                            OTP sent to{' '}
                            <span className="font-mono font-medium text-slate-900">
                              {countryCode} {phoneDigits}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmationResult(null);
                              setOtpCode('');
                              setAuthError(null);
                            }}
                            className="text-emerald-700 hover:underline font-medium cursor-pointer"
                          >
                            Change number
                          </button>
                        </div>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="Enter 6-digit OTP"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                        />
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {isSubmitting ? 'Verifying OTP...' : 'Verify OTP & Continue'}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </form>
                    )}
                    <div id="resinet-recaptcha-container" />
                  </div>
                )}

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    Phone &amp; identity hidden in resident chat
                  </span>
                  <span>Role-gated access</span>
                </div>
              </div>
            </div>

            {/* Right Column: Architectural Hero Image */}
            <div className="lg:col-span-6 flex">
              <div className="relative w-full min-h-[360px] lg:h-full rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                <img
                  src={RESINET_IMAGES.welcomeHero}
                  alt="Oakwood Residences landscaped courtyard and residential towers"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
                  <p className="text-xs font-medium text-emerald-300 mb-1.5">
                    Designed for Residents, Guards &amp; Committees
                  </p>
                  <p className="font-display text-xl sm:text-2xl font-semibold leading-snug">
                    Zero cluttered feeds. Direct guard emergency routing and effortless daily
                    operations.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Society Metrics Strip below Hero Split */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 mb-1">Daily Doorstep Coverage</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                4 Towers · 480 Flats
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 mb-1">Direct Guard SOS Routing</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                &lt; 45s Guard ETA
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 mb-1">Morning Supply Categories</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                Milk · Paper · Grocery
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs text-slate-500 mb-1">Resident Chat Privacy</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                Alias-Only Layer
              </p>
            </div>
          </div>
        </section>

        {/* Feature Sections */}
        <section id="daily-supply" className="border-t border-slate-200 bg-white py-14">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={RESINET_IMAGES.dailySupply}
                  alt="Morning glass milk bottles, folded newspaper, and fresh groceries on doorstep bench"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-medium text-emerald-700">
                01. Daily Supply &amp; Maintenance Ledger
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Every morning delivery and flat bill reconciled in one place.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Pause tomorrow&apos;s milk or newspaper delivery when traveling, adjust grocery
                quantities before 10 PM, and pay consolidated society maintenance dues via UPI or
                card with instant digital receipts.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <Milk className="w-5 h-5 text-emerald-700 mb-2" />
                  <h3 className="text-sm font-semibold text-slate-900">Doorstep Subscriptions</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Track milk, newspaper, and grocery schedules with one-click vacation pause.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <CreditCard className="w-5 h-5 text-emerald-700 mb-2" />
                  <h3 className="text-sm font-semibold text-slate-900">Maintenance &amp; Dues</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Transparent flat invoices, due dates, and admin collection tracking.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="guard-sos" className="border-t border-slate-200 bg-slate-50 py-14">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5 order-2 lg:order-1">
              <p className="text-xs font-medium text-red-600">
                02. Direct Guard SOS &amp; Backup Escalation
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                One-tap SOS routed straight to your nearest on-duty guard.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                No committee middlemen or multi-layer delays. RESINET routes your flat&apos;s
                emergency alert directly to the nearest active tower guard station—with automatic
                fallback to Main Gate Command if unacknowledged.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-lg bg-white border border-slate-200">
                  <ShieldAlert className="w-5 h-5 text-red-600 mb-2" />
                  <h3 className="text-sm font-semibold text-slate-900">Live Guard Status</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Know which lobby or gate guard is online and dispatched to your tower.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-white border border-slate-200">
                  <Users className="w-5 h-5 text-emerald-700 mb-2" />
                  <h3 className="text-sm font-semibold text-slate-900">Anonymous Resident Chat</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Coordinate with neighbors and pool bulk vendor bookings without leaking your
                    phone number.
                  </p>
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={RESINET_IMAGES.guardStation}
                  alt="Residential society security gatehouse with guard on digital console"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        <section id="flat-marketplace" className="border-t border-slate-200 bg-white py-14">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={RESINET_IMAGES.flat3bhk}
                  alt="Modern sunlit 3BHK apartment living room inside Oakwood Residences"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-medium text-emerald-700">
                03. Verified Buy, Sell &amp; Community Services
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Direct flat buy/sell, tower notices, and bulk vendor savings.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Explore flats for sale or rent verified by society membership, join neighbor groups
                for discounted AC wash or car detailing, check Lost &amp; Found, and read tower-wise
                notices without spam.
              </p>
              <div>
                <button
                  type="button"
                  onClick={scrollToLogin}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Building2 className="w-4 h-4" />
                  Enter Oakwood Society Portal
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>RESINET · Society &amp; Resident Coordination Platform</p>
          <p>Oakwood Residences · Privacy-First Architecture</p>
        </div>
      </footer>
    </div>
  );
};
