import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ActiveView,
  CustomerProfile,
  ServiceBooking,
} from '../types/store';
import {
  validateCustomerProfileForm,
  validateEmail,
  validateEmailAuthForm,
  validateOtpCodeInput,
  validatePhoneNumberInput,
} from '../utils/storeLogic';
import { PWAInstallButton } from './MobileAppInstall';

const COUNTRY_CODES = [
  { code: '+91', label: 'India +91' },
  { code: '+1', label: 'USA +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'UAE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+61', label: 'AU +61' },
] as const;

interface CustomerAuthViewProps {
  authReady: boolean;
  authUser: User | null;
  profile: CustomerProfile | null;
  bookings: ServiceBooking[];
  wishlistCount: number;
  authError: string | null;
  isSigningIn: boolean;
  pendingPhoneLabel: string | null;
  onSignInWithGoogle: () => void;
  onSendPhoneOtp: (
    rawPhone: string,
    recaptchaContainer: HTMLElement | null,
    countryDialCode?: string
  ) => Promise<boolean>;
  onVerifyPhoneOtp: (otpCode: string, optionalName?: string) => Promise<boolean>;
  onResetPhoneOtp: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailRegister: (fullName: string, email: string, password: string) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<boolean>;
  onClearAuthError: () => void;
  onSignOut: () => void;
  onSaveProfile: (data: {
    displayName: string;
    email?: string;
    phoneNumber?: string;
    defaultAddress: string;
    defaultCity: string;
    defaultPinCode: string;
  }) => Promise<void>;
  onNavigateView: (view: ActiveView) => void;
  onDeleteBooking?: (bookingId: string) => void;
  requireLoginForOrder?: boolean;
  requireLoginForBooking?: boolean;
}

export const CustomerAuthView: React.FC<CustomerAuthViewProps> = ({
  authReady,
  authUser,
  profile,
  bookings,
  wishlistCount,
  authError,
  isSigningIn,
  pendingPhoneLabel,
  onSignInWithGoogle,
  onSendPhoneOtp,
  onVerifyPhoneOtp,
  onResetPhoneOtp,
  onEmailSignIn,
  onEmailRegister,
  onSendPasswordReset,
  onClearAuthError,
  onSignOut,
  onSaveProfile,
  onNavigateView,
  onDeleteBooking,
  requireLoginForOrder = false,
  requireLoginForBooking = false,
}) => {
  const [authMethod, setAuthMethod] = useState<'mobile' | 'email'>('mobile');
  const [emailMode, setEmailMode] = useState<'signin' | 'register'>('signin');

  // Mobile Phone OTP UI state
  const [countryDialCode, setCountryDialCode] = useState('+91');
  const [mobileInput, setMobileInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpNameInput, setOtpNameInput] = useState('');
  const [phoneFieldError, setPhoneFieldError] = useState<string | null>(null);
  const [otpFieldError, setOtpFieldError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  // Email ID sign-in / registration UI state
  const [emailFullName, setEmailFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailErrors, setEmailErrors] = useState<Record<string, string>>({});
  const [resetSentMessage, setResetSentMessage] = useState<string | null>(null);

  // Authenticated delivery profile state
  const [displayName, setDisplayName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [defaultCity, setDefaultCity] = useState('');
  const [defaultPinCode, setDefaultPinCode] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setFormErrors({});
    setSaveMessage(null);
  }, [authUser?.uid]);

  useEffect(() => {
    if (!pendingPhoneLabel) {
      setOtpInput('');
      setPhoneFieldError(null);
      setOtpFieldError(null);
      setResendCooldown(0);
    }
  }, [pendingPhoneLabel]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || authUser?.displayName || '');
      setProfileEmail(profile.email || authUser?.email || '');
      setProfilePhone(profile.phoneNumber || authUser?.phoneNumber || '');
      setDefaultAddress(profile.defaultAddress || '');
      setDefaultCity(profile.defaultCity || '');
      setDefaultPinCode(profile.defaultPinCode || '');
    } else if (authUser) {
      setDisplayName(
        authUser.displayName || authUser.email?.split('@')[0] || authUser.phoneNumber || ''
      );
      setProfileEmail(authUser.email || '');
      setProfilePhone(authUser.phoneNumber || '');
      setDefaultAddress('');
      setDefaultCity('');
      setDefaultPinCode('');
    } else {
      setDisplayName('');
      setProfileEmail('');
      setProfilePhone('');
      setDefaultAddress('');
      setDefaultCity('');
      setDefaultPinCode('');
    }
  }, [profile, authUser]);

  const switchAuthMethod = (next: 'mobile' | 'email') => {
    setAuthMethod(next);
    setPhoneFieldError(null);
    setOtpFieldError(null);
    setEmailErrors({});
    setResetSentMessage(null);
    onClearAuthError();
  };

  const switchEmailMode = (next: 'signin' | 'register') => {
    setEmailMode(next);
    setEmailErrors({});
    setResetSentMessage(null);
    onClearAuthError();
  };

  const handleSendOtpClick = async () => {
    if (isSigningIn || (pendingPhoneLabel && resendCooldown > 0)) return;
    onClearAuthError();
    const phoneErr = validatePhoneNumberInput(mobileInput, countryDialCode);
    setPhoneFieldError(phoneErr);
    if (phoneErr) return;

    setOtpFieldError(null);
    const sent = await onSendPhoneOtp(mobileInput, recaptchaContainerRef.current, countryDialCode);
    if (sent) {
      setResendCooldown(30);
    }
  };

  const handleMobileOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearAuthError();

    if (!pendingPhoneLabel) {
      if (!otpInput.trim()) {
        await handleSendOtpClick();
        return;
      }
      const phoneErr = validatePhoneNumberInput(mobileInput, countryDialCode);
      setPhoneFieldError(phoneErr);
      const otpErr = validateOtpCodeInput(otpInput);
      setOtpFieldError(
        otpErr || 'Click Send OTP first to receive your 6-digit SMS verification code.'
      );
      return;
    }

    const otpErr = validateOtpCodeInput(otpInput);
    setOtpFieldError(otpErr);
    if (otpErr) return;

    await onVerifyPhoneOtp(otpInput, otpNameInput);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetSentMessage(null);
    const errors = validateEmailAuthForm(emailMode, {
      fullName: emailFullName,
      email: emailInput,
      password: passwordInput,
    });
    setEmailErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (emailMode === 'signin') {
      await onEmailSignIn(emailInput, passwordInput);
    } else {
      await onEmailRegister(emailFullName, emailInput, passwordInput);
    }
  };

  const handleForgotPassword = async () => {
    setResetSentMessage(null);
    onClearAuthError();
    if (!validateEmail(emailInput)) {
      setEmailErrors((prev) => ({
        ...prev,
        email: 'Enter your registered email ID first to receive a password reset link.',
      }));
      return;
    }
    setEmailErrors({});
    const ok = await onSendPasswordReset(emailInput);
    if (ok) {
      setResetSentMessage(
        `Password reset link sent to ${emailInput.trim()}. Check your inbox to set a new password.`
      );
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    const validation = validateCustomerProfileForm({
      displayName,
      email: profileEmail,
      phoneNumber: profilePhone,
      defaultAddress,
      defaultCity,
      defaultPinCode,
    });
    setFormErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setIsSaving(true);
    try {
      await onSaveProfile({
        displayName,
        email: profileEmail,
        phoneNumber: profilePhone,
        defaultAddress,
        defaultCity,
        defaultPinCode,
      });
      setSaveMessage({
        ok: true,
        text: 'Saved delivery details. Future checkouts and bookings will prefill automatically.',
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('Quota exceeded')
          ? 'Daily database quota reached. Please try again tomorrow.'
          : 'Could not save your delivery details right now. Please try again.';
      setSaveMessage({ ok: false, text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  if (!authReady) {
    return (
      <section className="py-12 sm:py-16 max-w-4xl mx-auto">
        <div className="rounded-2xl border border-[#EFE3E3] bg-white p-8 sm:p-12 text-center">
          <p className="text-sm text-[#755A60]">Checking customer session...</p>
        </div>
      </section>
    );
  }

  if (!authUser) {
    return (
      <section className="py-8 sm:py-12 space-y-8">
        <div className="border-b border-[#EFE3E3] pb-5 sm:pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
            Customer Account
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-medium text-[#241115]">
            Login or Register
          </h1>
          <p className="mt-1.5 text-sm text-[#755A60] max-w-[62ch]">
            Sign in with your mobile phone number, use your Email ID, or continue with Google.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
          {/* Left: Login / Register Card */}
          <div className="lg:col-span-6 rounded-2xl border border-[#EFE3E3] bg-white p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Member Access</span>
              </span>

              {requireLoginForOrder && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-[#F2C6C6] bg-[#FDF2F4] p-3.5 text-xs text-[#7F1D1D]"
                >
                  Please sign in to place your order. Your shopping bag items are saved and will open for checkout right after you sign in.
                </div>
              )}

              {requireLoginForBooking && !requireLoginForOrder && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-[#F2C6C6] bg-[#FDF2F4] p-3.5 text-xs text-[#7F1D1D]"
                >
                  Please sign in to confirm your studio appointment. You will return directly to Services after signing in.
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#F5C2C7] bg-[#FDF2F2] p-3.5 text-xs text-[#842029]"
                >
                  {authError}
                </div>
              )}

              {/* Sign-in Method Tabs */}
              <div
                role="tablist"
                aria-label="Sign-in method"
                className="mt-5 grid grid-cols-2 rounded-xl border border-[#EFE3E3] bg-[#FDFBF9] p-1 gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMethod === 'mobile'}
                  onClick={() => switchAuthMethod('mobile')}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                    authMethod === 'mobile'
                      ? 'bg-[#B91C1C] text-white shadow-xs'
                      : 'text-[#593E43] hover:text-[#241115]'
                  }`}
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Mobile Phone</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMethod === 'email'}
                  onClick={() => switchAuthMethod('email')}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                    authMethod === 'email'
                      ? 'bg-[#B91C1C] text-white shadow-xs'
                      : 'text-[#593E43] hover:text-[#241115]'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Email ID</span>
                </button>
              </div>

              {/* Mobile Phone OTP Sign In */}
              {authMethod === 'mobile' && (
                <div className="mt-5 space-y-4">
                  <form onSubmit={handleMobileOtpSubmit} noValidate className="space-y-4">
                    {/* 1st Bar: Compact Country / Region + Mobile Phone Number */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label
                          htmlFor="auth-mobile"
                          className="block text-xs font-semibold text-[#241115]"
                        >
                          Country / Region &amp; Mobile Phone Number
                        </label>
                        {pendingPhoneLabel && (
                          <button
                            type="button"
                            onClick={() => {
                              setOtpInput('');
                              setPhoneFieldError(null);
                              setOtpFieldError(null);
                              onResetPhoneOtp();
                            }}
                            className="text-[11px] font-semibold text-[#B91C1C] hover:underline shrink-0"
                          >
                            Change number
                          </button>
                        )}
                      </div>

                      <div className="flex items-stretch gap-2">
                        <select
                          id="auth-country-code"
                          aria-label="Country / Region"
                          value={countryDialCode}
                          disabled={Boolean(pendingPhoneLabel)}
                          onChange={(e) => setCountryDialCode(e.target.value)}
                          className="w-[106px] sm:w-[116px] shrink-0 rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-2.5 py-2.5 text-xs font-medium text-[#241115] focus:border-[#B91C1C] focus:outline-none disabled:opacity-65"
                        >
                          {COUNTRY_CODES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.label}
                            </option>
                          ))}
                        </select>

                        <input
                          id="auth-mobile"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel-national"
                          readOnly={Boolean(pendingPhoneLabel)}
                          value={mobileInput}
                          onChange={(e) => {
                            setMobileInput(e.target.value);
                            if (phoneFieldError) setPhoneFieldError(null);
                          }}
                          placeholder={
                            countryDialCode === '+91' ? '98765 43210' : 'Mobile number'
                          }
                          className="flex-1 min-w-0 rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm font-mono-num text-[#241115] focus:border-[#B91C1C] focus:outline-none read-only:opacity-75"
                        />

                        <button
                          id="sign-in-button"
                          type="button"
                          onClick={() => void handleSendOtpClick()}
                          disabled={isSigningIn || (Boolean(pendingPhoneLabel) && resendCooldown > 0)}
                          className="shrink-0 rounded-lg border border-[#B91C1C] bg-white px-3 sm:px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C] whitespace-nowrap transition-colors hover:bg-[#B91C1C] hover:text-white disabled:opacity-50"
                        >
                          {isSigningIn && !pendingPhoneLabel
                            ? 'Sending...'
                            : pendingPhoneLabel
                            ? resendCooldown > 0
                              ? `Resend (${resendCooldown}s)`
                              : 'Resend OTP'
                            : 'Send OTP'}
                        </button>
                      </div>

                      {phoneFieldError && (
                        <p className="mt-1 text-xs text-[#B91C1C]">{phoneFieldError}</p>
                      )}
                      {pendingPhoneLabel && (
                        <p className="mt-1 text-[11px] font-medium text-[#1E462A]">
                          6-digit verification code sent to{' '}
                          <span className="font-mono-num font-semibold">{pendingPhoneLabel}</span>.
                        </p>
                      )}
                    </div>

                    {/* 2nd Bar: OTP Verification */}
                    <div>
                      <label
                        htmlFor="auth-otp"
                        className="block text-xs font-semibold text-[#241115] mb-1"
                      >
                        OTP Verification
                      </label>
                      <div className="flex items-stretch gap-2">
                        <input
                          id="auth-otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => {
                            setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                            if (otpFieldError) setOtpFieldError(null);
                          }}
                          placeholder="Enter 6-digit OTP"
                          className="flex-1 min-w-0 rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm font-mono-num tracking-[0.2em] text-[#241115] placeholder:tracking-normal focus:border-[#B91C1C] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isSigningIn}
                          className="shrink-0 rounded-lg bg-[#B91C1C] px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#991B1B] disabled:opacity-60"
                        >
                          {isSigningIn && pendingPhoneLabel ? 'Verifying...' : 'Verify & Sign In'}
                        </button>
                      </div>
                      {otpFieldError && (
                        <p className="mt-1 text-xs text-[#B91C1C]">{otpFieldError}</p>
                      )}
                    </div>

                    {pendingPhoneLabel && (
                      <div>
                        <label
                          htmlFor="auth-otp-name"
                          className="block text-xs font-semibold text-[#241115] mb-1"
                        >
                          Your Name{' '}
                          <span className="font-normal text-[#755A60]">
                            (optional for new accounts)
                          </span>
                        </label>
                        <input
                          id="auth-otp-name"
                          type="text"
                          autoComplete="name"
                          value={otpNameInput}
                          onChange={(e) => setOtpNameInput(e.target.value)}
                          placeholder="Ananya Sharma"
                          className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                        />
                      </div>
                    )}
                  </form>
                </div>
              )}

              {/* Invisible Firebase reCAPTCHA anchor */}
              <div id="recaptcha-container" ref={recaptchaContainerRef} />

              {/* Email ID Sign In / Register */}
              {authMethod === 'email' && (
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#F7EAEC] pb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#241115]">
                    <Mail className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />
                    <span>
                      {emailMode === 'signin'
                        ? 'Sign in with Email ID'
                        : 'Register with Email ID'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => switchEmailMode(emailMode === 'signin' ? 'register' : 'signin')}
                    className="text-xs font-semibold text-[#B91C1C] hover:underline"
                  >
                    {emailMode === 'signin' ? 'Create Account' : 'Existing user? Sign In'}
                  </button>
                </div>

                {resetSentMessage && (
                  <div
                    role="status"
                    className="rounded-xl border border-[#C6DFCB] bg-[#F3FAF5] p-3 text-xs text-[#1E462A]"
                  >
                    {resetSentMessage}
                  </div>
                )}

                <form onSubmit={handleEmailSubmit} noValidate className="space-y-3.5">
                  {emailMode === 'register' && (
                    <div>
                      <label
                        htmlFor="auth-email-name"
                        className="block text-xs font-semibold text-[#241115] mb-1"
                      >
                        Full Name
                      </label>
                      <input
                        id="auth-email-name"
                        type="text"
                        autoComplete="name"
                        value={emailFullName}
                        onChange={(e) => setEmailFullName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                      />
                      {emailErrors.fullName && (
                        <p className="mt-1 text-xs text-[#B91C1C]">{emailErrors.fullName}</p>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-semibold text-[#241115] mb-1"
                    >
                      Email ID
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                    />
                    {emailErrors.email && (
                      <p className="mt-1 text-xs text-[#B91C1C]">{emailErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-semibold text-[#241115]"
                      >
                        Password
                      </label>
                      {emailMode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          disabled={isSigningIn}
                          className="text-[11px] font-semibold text-[#B91C1C] hover:underline disabled:opacity-60"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          emailMode === 'signin' ? 'current-password' : 'new-password'
                        }
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] pl-3 pr-10 py-2.5 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#755A60] hover:text-[#241115]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {emailErrors.password && (
                      <p className="mt-1 text-xs text-[#B91C1C]">{emailErrors.password}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSigningIn}
                    className="w-full rounded-lg bg-[#B91C1C] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] disabled:opacity-60"
                  >
                    {isSigningIn
                      ? emailMode === 'signin'
                        ? 'Signing In...'
                        : 'Creating Account...'
                      : emailMode === 'signin'
                      ? 'Sign In with Email ID'
                      : 'Create Account'}
                  </button>
                </form>
              </div>
              )}

              {/* Google OAuth Alternative */}
              <div className="mt-6">
                <div className="relative flex items-center justify-center">
                  <div className="border-t border-[#EFE3E3] w-full" />
                  <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-[#755A60] whitespace-nowrap">
                    or continue with
                  </span>
                  <div className="border-t border-[#EFE3E3] w-full" />
                </div>

                <button
                  type="button"
                  onClick={onSignInWithGoogle}
                  disabled={isSigningIn}
                  className="mt-4 w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-5 py-3 text-sm font-semibold text-[#241115] transition-colors hover:border-[#241115] hover:bg-white disabled:opacity-60"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </div>
            </div>

            <div className="mt-7 pt-5 border-t border-[#F7EAEC] space-y-3">
              <p className="text-xs text-[#755A60]">
                Browsing the store is open to everyone — customer login is required before placing any order.
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onNavigateView('track-order')}
                  className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline"
                >
                  <span>Track Order</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('catalog')}
                  className="inline-flex items-center gap-1 text-[#241115] hover:text-[#B91C1C]"
                >
                  <span>Browse Catalog</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <PWAInstallButton variant="compact" />
              </div>
            </div>
          </div>

          {/* Right: Editorial Member Benefits */}
          <div className="lg:col-span-6 rounded-2xl bg-[#3B0A14] text-[#FDFBF9] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F4D59A]">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Inside Your Member Profile</span>
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-medium">
                One profile across online &amp; flagship studios.
              </h2>

              <div className="mt-6 space-y-5">
                <div className="border-t border-white/15 pt-4 flex items-start gap-3">
                  <Heart className="h-4 w-4 text-[#F4D59A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-white">
                      Synced Beauty Wishlist
                    </h3>
                    <p className="mt-0.5 text-xs text-[#EAD7DB] leading-relaxed">
                      Save cleansers, serums, salon haircare, and fragrances across your phone,
                      tablet, and computer.
                    </p>
                  </div>
                </div>

                <div className="border-t border-white/15 pt-4 flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-[#F4D59A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-white">
                      Express Delivery Details
                    </h3>
                    <p className="mt-0.5 text-xs text-[#EAD7DB] leading-relaxed">
                      Store your default street address, city, and PIN code for one-tap checkout
                      prefill.
                    </p>
                  </div>
                </div>

                <div className="border-t border-white/15 pt-4 flex items-start gap-3">
                  <Calendar className="h-4 w-4 text-[#F4D59A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="font-sans text-sm font-semibold text-white">
                      Studio Consultations
                    </h3>
                    <p className="mt-0.5 text-xs text-[#EAD7DB] leading-relaxed">
                      Keep all Bandra West, Lower Parel, Khan Market, Indiranagar &amp; Jubilee
                      Hills appointments organized in one place.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-6 pt-4 border-t border-white/15 text-xs text-[#EAD7DB]">
              Sign in with Mobile Phone, Email ID, or Google · Protected by private owner-only account storage.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const primaryIdentifier =
    authUser.phoneNumber || authUser.email || profile?.phoneNumber || profile?.email || '';
  const initials = (
    profile?.displayName ||
    authUser.displayName ||
    authUser.phoneNumber ||
    authUser.email ||
    'K'
  )
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <section className="py-8 sm:py-10 space-y-8">
      {/* Header + Sign Out */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE3E3] pb-6">
        <div className="flex items-center gap-4 min-w-0">
          {authUser.photoURL ? (
            <img
              src={authUser.photoURL}
              alt={profile?.displayName || authUser.displayName || 'Customer avatar'}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-xl object-cover border border-[#EFE3E3] shrink-0"
            />
          ) : (
            <div className="h-14 w-14 rounded-xl bg-[#3B0A14] text-white flex items-center justify-center font-display text-xl font-medium shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
              Customer Account
            </p>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-medium text-[#241115] truncate">
              {profile?.displayName || authUser.displayName || 'kcross india store Customer'}
            </h1>
            <p className="text-xs sm:text-sm text-[#755A60] truncate">{primaryIdentifier}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 rounded-lg border border-[#EFE3E3] bg-white px-4 py-2.5 text-xs font-semibold text-[#241115] transition-colors hover:border-[#241115]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Quick Account Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#EFE3E3] bg-white p-4 sm:p-5 flex items-center justify-between">
          <div>
            <span className="text-xs text-[#755A60]">Studio Appointments</span>
            <p className="mt-1 font-display text-2xl font-medium text-[#241115] tabular-nums">
              {bookings.length}
            </p>
          </div>
          <Calendar className="h-5 w-5 text-[#B91C1C]" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={() => onNavigateView('wishlist')}
          className="rounded-xl border border-[#EFE3E3] bg-white p-4 sm:p-5 flex items-center justify-between text-left transition-colors hover:border-[#B91C1C]"
        >
          <div>
            <span className="text-xs text-[#755A60]">Saved Wishlist</span>
            <p className="mt-1 font-display text-2xl font-medium text-[#241115] tabular-nums">
              {wishlistCount} items
            </p>
          </div>
          <Heart className="h-5 w-5 text-[#B91C1C]" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Saved Delivery Address Form */}
        <div className="lg:col-span-5 rounded-2xl border border-[#EFE3E3] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Express Checkout Profile</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-medium text-[#241115]">
            Delivery Details
          </h2>
          <p className="mt-1 text-xs text-[#755A60]">
            Used to prefill shipping details at checkout. Stored privately to your account.
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[#F5C2C7] bg-[#FDF2F2] p-3 text-xs text-[#842029]"
            >
              {authError}
            </div>
          )}

          {saveMessage && (
            <div
              role="status"
              className={`mt-4 rounded-xl border p-3 text-xs flex items-start gap-2 ${
                saveMessage.ok
                  ? 'border-[#C6DFCB] bg-[#F3FAF5] text-[#1E462A]'
                  : 'border-[#F5C2C7] bg-[#FDF2F2] text-[#842029]'
              }`}
            >
              {saveMessage.ok && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />}
              <span>{saveMessage.text}</span>
            </div>
          )}

          <form onSubmit={handleProfileSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-[#241115] mb-1">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
              />
              {formErrors.displayName && (
                <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.displayName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="prof-email" className="block text-xs font-semibold text-[#241115] mb-1">
                  Email ID
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                />
                {formErrors.email && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#241115] mb-1">
                  Mobile Phone
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="Enter mobile number with country code"
                  className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm font-mono-num text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                />
                {formErrors.phoneNumber && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.phoneNumber}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="prof-address" className="block text-xs font-semibold text-[#241115] mb-1">
                Default Street Address
              </label>
              <textarea
                id="prof-address"
                rows={2}
                value={defaultAddress}
                onChange={(e) => setDefaultAddress(e.target.value)}
                placeholder="Flat / House No., Building, Street"
                className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
              />
              {formErrors.defaultAddress && (
                <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.defaultAddress}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="prof-city" className="block text-xs font-semibold text-[#241115] mb-1">
                  City
                </label>
                <input
                  id="prof-city"
                  type="text"
                  value={defaultCity}
                  onChange={(e) => setDefaultCity(e.target.value)}
                  placeholder="Mumbai"
                  className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                />
                {formErrors.defaultCity && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.defaultCity}</p>
                )}
              </div>

              <div>
                <label htmlFor="prof-pin" className="block text-xs font-semibold text-[#241115] mb-1">
                  PIN Code
                </label>
                <input
                  id="prof-pin"
                  type="text"
                  value={defaultPinCode}
                  onChange={(e) => setDefaultPinCode(e.target.value)}
                  placeholder="400050"
                  className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2.5 text-sm font-mono-num text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                />
                {formErrors.defaultPinCode && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.defaultPinCode}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full rounded-lg bg-[#B91C1C] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] disabled:opacity-60"
            >
              {isSaving ? 'Saving Profile...' : 'Save Delivery Profile'}
            </button>
          </form>
        </div>

        {/* Studio Appointments */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#EFE3E3] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-medium text-[#241115]">
                Studio Appointments
              </h2>
              <button
                type="button"
                onClick={() => onNavigateView('services')}
                className="text-xs font-semibold text-[#B91C1C] hover:underline"
              >
                Book Consultation →
              </button>
            </div>

            {bookings.length === 0 ? (
              <p className="text-sm text-[#755A60] py-4">
                No upcoming consultations booked yet. Reserve a complimentary skin, shade-match, or
                fragrance session at our studios.
              </p>
            ) : (
              <div className="space-y-3">
                {bookings.slice(0, 5).map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-[#EFE3E3] bg-[#FDFBF9] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#755A60]">
                        <span className="font-mono-num font-semibold text-[#241115]">{b.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#2E6F40]">{b.status}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#241115]">{b.serviceName}</p>
                      <p className="text-xs text-[#755A60]">{b.storeName}</p>
                    </div>
                    <div className="flex items-center gap-3 ml-auto">
                      <div className="text-right text-xs text-[#241115] tabular-nums">
                        <p className="font-semibold">{b.date}</p>
                        <p className="text-[#755A60]">{b.timeSlot}</p>
                      </div>
                      {onDeleteBooking && (
                        <button
                          type="button"
                          onClick={() => onDeleteBooking(b.id)}
                          aria-label={`Delete appointment ${b.id}`}
                          title="Delete appointment"
                          className="p-2 rounded-lg border border-transparent text-[#755A60] hover:text-[#B91C1C] hover:bg-[#FDF2F2] hover:border-[#F5C2C7] transition-colors shrink-0"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
