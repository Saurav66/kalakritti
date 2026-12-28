import { ArrowRight, CheckCircle2, Phone, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  auth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from '../lib/firebase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onPhoneVerified: (phone: string) => void;
  heading?: string;
  subtitle?: string;
}

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'UAE +971' },
  { code: '+65', label: 'SG +65' },
];

export function AuthModal({
  open,
  onClose,
  onGoogleSignIn,
  onPhoneVerified,
  heading = 'Sign in or create an account',
  subtitle = 'Use your mobile number and a one-time SMS code. New numbers create an account automatically.',
}: AuthModalProps) {
  const [countryCode, setCountryCode] = useState('+91');
  const [localPhone, setLocalPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp' | 'done'>('phone');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerId = 'kalakritti-recaptcha-container';

  // Cleanup reCAPTCHA cleanly when modal closes
  useEffect(() => {
    if (!open) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
      confirmationRef.current = null;
      setStep('phone');
      setOtp('');
      setErrorMsg('');
      setResendCooldown(0);
    }
  }, [open]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  if (!open) return null;

  const digits = localPhone.replace(/\D/g, '');
  const fullPhone = `${countryCode}${digits}`;

  const getFriendlyPhoneError = (err: unknown): string => {
    const code = typeof err === 'object' && err !== null && 'code' in err
      ? String(err.code)
      : '';
    if (code === 'auth/invalid-phone-number') {
      return 'Please enter a valid mobile number (e.g., 9876543210).';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Phone sign-in is disabled for this app. Enable Authentication → Sign-in method → Phone in Firebase Console, or continue with Google.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This website is not authorized for sign-in yet. Add kalakritti.com under Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (code === 'auth/invalid-verification-code') {
      return 'That 6-digit OTP is incorrect. Please check the SMS and try again.';
    }
    if (code === 'auth/code-expired' || code === 'auth/session-expired') {
      return 'This OTP expired. Please tap Resend OTP for a fresh code.';
    }
    if (code === 'auth/too-many-requests' || code === 'auth/quota-exceeded') {
      return 'Too many verification attempts. Wait a while before requesting another code.';
    }
    if (code === 'auth/captcha-check-failed' || code === 'auth/invalid-app-credential' || code === 'auth/missing-app-credential') {
      return 'The phone verification check failed. Refresh the page and try again; if it continues, check Firebase reCAPTCHA and authorized-domain settings.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Could not reach Firebase. Check your internet connection and try again.';
    }
    return 'Could not send OTP right now. Confirm Phone Auth is enabled in Firebase Console or try Google sign-in below.';
  };

  const getFriendlyGoogleError = (err: unknown): string => {
    const code = typeof err === 'object' && err !== null && 'code' in err
      ? String(err.code)
      : '';
    if (code === 'auth/popup-closed-by-user') {
      return 'The Google sign-in window was closed before sign-in finished.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This website is not authorized for sign-in yet. Add kalakritti.com under Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Google sign-in is disabled for this app. Enable the Google provider under Firebase Console → Authentication → Sign-in method.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Could not reach Google or Firebase. Check your internet connection and try again.';
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return 'An account already uses this email with another sign-in method. Sign in with that method first.';
    }
    return 'Google sign-in could not complete. Check that the Google provider is enabled and kalakritti.com is listed as an authorized domain in Firebase.';
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg('');

    if (digits.length < 7 || digits.length > 14) {
      setErrorMsg('Please enter a valid mobile number.');
      return;
    }

    setSending(true);
    try {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }

      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;

      const result = await signInWithPhoneNumber(auth, fullPhone, verifier);
      confirmationRef.current = result;
      setStep('otp');
      setResendCooldown(30);
    } catch (err) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
      setErrorMsg(getFriendlyPhoneError(err));
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setErrorMsg('Enter the 6-digit code sent to your phone.');
      return;
    }
    if (!confirmationRef.current) {
      setErrorMsg('Session expired. Please request a new OTP.');
      setStep('phone');
      return;
    }

    setVerifying(true);
    try {
      const cred = await confirmationRef.current.confirm(cleanOtp);
      const verifiedNumber = cred.user.phoneNumber || fullPhone;
      setStep('done');
      onPhoneVerified(verifiedNumber);
      window.setTimeout(() => onClose(), 700);
    } catch (err) {
      setErrorMsg(getFriendlyPhoneError(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setGoogleBusy(true);
    try {
      await onGoogleSignIn();
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyGoogleError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="w-full max-w-md bg-card border-2 border-[#50B3FF] rounded-[1rem] shadow-2xl overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-linen border-b border-oat flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#FFF067] border-2 border-[#07002F] flex items-center justify-center text-[#07002F] shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <h2 id="auth-modal-title" className="text-lg font-extrabold text-ink tracking-[-0.02em]">
              {heading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-clay hover:text-ink hover:bg-card cursor-pointer transition-colors"
            aria-label="Close sign-in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {step === 'done' ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#15803D] dark:text-[#53E84D] mx-auto" />
              <h3 className="text-xl font-extrabold text-ink">Phone verified!</h3>
              <p className="text-sm text-clay font-mono">{fullPhone}</p>
            </div>
          ) : step === 'phone' ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <p className="text-sm text-clay leading-relaxed">{subtitle}</p>

              <div>
                <label htmlFor="auth-phone" className="block text-xs font-bold text-ink mb-1.5">
                  Mobile Number
                </label>
                <div className="flex gap-2">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="px-2.5 py-3 border-2 border-oat bg-paper text-sm font-mono font-semibold text-ink rounded-[15px] focus:outline-none focus:border-[#50B3FF] shrink-0"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    id="auth-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    required
                    value={localPhone}
                    onChange={(e) => setLocalPhone(e.target.value.replace(/[^\d\s-]/g, '').slice(0, 15))}
                    placeholder="98765 43210"
                    className="flex-1 min-w-0 px-4 py-3 border-2 border-oat bg-paper text-sm font-mono text-ink placeholder:text-clay/60 rounded-[15px] focus:outline-none focus:border-[#50B3FF]"
                  />
                </div>
              </div>

              {errorMsg ? (
                <p className="text-xs font-medium text-rust leading-relaxed bg-linen/70 border border-rust/30 rounded-[12px] p-3">
                  {errorMsg}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={sending || digits.length < 7}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#07002F] dark:bg-[#50B3FF] text-[#FAFAFA] dark:text-[#07002F] text-sm font-bold hover:bg-[#9D2F55] dark:hover:bg-[#F177A4] disabled:opacity-40 transition-colors cursor-pointer"
              >
                {sending ? 'Sending OTP...' : 'Continue with SMS code'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <p className="text-sm text-clay leading-relaxed">
                Enter the 6-digit code sent to <strong className="text-ink font-mono">{fullPhone}</strong>.{' '}
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setOtp('');
                    setErrorMsg('');
                  }}
                  className="text-sage font-bold hover:underline cursor-pointer"
                >
                  Change
                </button>
              </p>

              <div>
                <label htmlFor="auth-otp" className="block text-xs font-bold text-ink mb-1.5">
                  One-Time Password (OTP)
                </label>
                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full px-4 py-3 border-2 border-[#50B3FF] bg-paper text-center text-xl font-mono font-bold tracking-[0.4em] text-ink rounded-[15px] focus:outline-none"
                />
              </div>

              {errorMsg ? (
                <p className="text-xs font-medium text-rust leading-relaxed bg-linen/70 border border-rust/30 rounded-[12px] p-3">
                  {errorMsg}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={verifying || otp.length !== 6}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#53E84D] border-2 border-[#07002F] text-[#07002F] text-sm font-bold hover:bg-[#FFF067] disabled:opacity-40 transition-colors cursor-pointer"
              >
                {verifying ? 'Verifying...' : 'Verify & Continue'}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || sending}
                  onClick={() => void handleSendOtp()}
                  className="text-xs font-bold text-sage hover:underline disabled:text-clay disabled:no-underline cursor-pointer"
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {/* Hidden reCAPTCHA mount point */}
          <div id={recaptchaContainerId} className="flex justify-center" />

          {step !== 'done' ? (
            <div className="pt-4 border-t border-oat space-y-3">
              <div className="flex items-center gap-1.5 text-[11px] text-clay justify-center">
                <ShieldCheck className="w-3.5 h-3.5 text-sage shrink-0" />
                <span>Your account stays linked to your verified sign-in</span>
              </div>

              <button
                type="button"
                disabled={googleBusy}
                onClick={handleGoogle}
                className="w-full py-2.5 rounded-full border-2 border-oat bg-paper text-xs font-bold text-ink hover:border-[#50B3FF] hover:bg-card transition-colors cursor-pointer disabled:opacity-50"
              >
                {googleBusy ? 'Opening Google...' : 'Continue with Google'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
