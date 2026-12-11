"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ClipboardEvent } from "react";
import { ArrowRight, LockKeyhole, Mail, Phone, ShieldCheck } from "lucide-react";
import {
  isSupabaseAuthConfigured,
  requestSignInOtp,
  requestSignUpOtp,
  signInWithPassword,
  useAuthSession,
  verifyOneTimePassword,
  type AuthMethod,
  type AuthOperationResult,
} from "../../lib/auth";

type AuthTab = "signup" | "signin";
type SignInMethod = "password" | "otp";
type AuthNotice = {
  kind: "success" | "error";
  message: string;
  demoOtp?: string;
};

const COUNTRY_CODES = [
  { code: "+254", name: "Kenya" },
  { code: "+1", name: "US / Canada" },
];

function getPhoneIdentifier(phone: string, countryCode: string): string {
  const enteredDigits = phone.replace(/\D/g, "");
  const countryDigits = countryCode.slice(1);
  const localDigits = enteredDigits.startsWith(countryDigits)
    ? enteredDigits.slice(countryDigits.length)
    : enteredDigits;
  return `${countryCode}${localDigits}`;
}

export default function AuthPage() {
  const router = useRouter();
  const { user } = useAuthSession();
  const [tab, setTab] = useState<AuthTab>("signup");
  const [method, setMethod] = useState<AuthMethod>("email");
  const [signInMethod, setSignInMethod] = useState<SignInMethod>("password");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState("+254");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<AuthNotice | null>(null);
  const otpInputs = useRef<(HTMLInputElement | null)[]>([]);

  const identifier =
    method === "email"
      ? email.trim().toLowerCase()
      : getPhoneIdentifier(phone, countryCode);
  const demoMode = !isSupabaseAuthConfigured();

  function resetVerification() {
    setAwaitingOtp(false);
    setOtp(["", "", "", "", "", ""]);
    setNotice(null);
  }

  function selectTab(nextTab: AuthTab) {
    setTab(nextTab);
    resetVerification();
    setPassword("");
    setConfirmPassword("");
  }

  function selectMethod(nextMethod: AuthMethod) {
    setMethod(nextMethod);
    resetVerification();
  }

  function showResultError(
    result: AuthOperationResult,
  ): result is Extract<AuthOperationResult, { ok: false }> {
    if (!result.ok) {
      setNotice({ kind: "error", message: result.error });
      return true;
    }
    return false;
  }

  async function sendOtp() {
    setNotice(null);
    setBusy(true);
    try {
      const result =
        tab === "signup"
          ? await requestSignUpOtp({ method, identifier, password })
          : await requestSignInOtp(method, identifier);
      if (showResultError(result)) {
        return;
      }
      if (!result.requiresVerification) {
        router.push("/check-in");
        return;
      }

      setAwaitingOtp(true);
      setOtp(["", "", "", "", "", ""]);
      setNotice({
        kind: "success",
        message: "Your verification code is ready. It expires in five minutes.",
        demoOtp: result.demoOtp,
      });
      window.setTimeout(() => otpInputs.current[0]?.focus(), 0);
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "The verification code could not be sent. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function submitPasswordLogin() {
    setNotice(null);
    setBusy(true);
    try {
      const result = await signInWithPassword(method, identifier, password);
      if (showResultError(result)) {
        return;
      }
      router.push("/check-in");
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Sign in could not be completed. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    setNotice(null);
    setBusy(true);
    try {
      const result = await verifyOneTimePassword({
        method,
        identifier,
        code: otp.join(""),
        purpose: tab,
      });
      if (showResultError(result)) {
        return;
      }
      router.push("/check-in");
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "The code could not be verified. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) {
      return;
    }

    if (awaitingOtp) {
      await verifyOtp();
      return;
    }

    if (tab === "signup") {
      if (password !== confirmPassword) {
        setNotice({ kind: "error", message: "Your passwords do not match." });
        return;
      }
      await sendOtp();
      return;
    }

    if (signInMethod === "otp") {
      await sendOtp();
      return;
    }
    await submitPasswordLogin();
  }

  function handleOtpChange(index: number, value: string) {
    const digits = value.replace(/\D/g, "");
    if (digits.length > 1) {
      const pastedDigits = digits.slice(0, 6);
      setOtp(
        Array.from({ length: 6 }, (_, digitIndex) => pastedDigits[digitIndex] ?? ""),
      );
      otpInputs.current[Math.min(pastedDigits.length, 5)]?.focus();
      return;
    }

    const digit = digits.slice(-1);
    const nextOtp = [...otp];
    nextOtp[index] = digit;
    setOtp(nextOtp);
    if (digit && index < 5) {
      otpInputs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, key: string) {
    if (key === "Backspace" && !otp[index] && index > 0) {
      otpInputs.current[index - 1]?.focus();
    }
  }

  function handleOtpPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pastedCode = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pastedCode) {
      return;
    }
    event.preventDefault();
    setOtp(Array.from({ length: 6 }, (_, index) => pastedCode[index] ?? ""));
    otpInputs.current[Math.min(pastedCode.length, 5)]?.focus();
  }

  async function resendOtp() {
    setAwaitingOtp(false);
    setOtp(["", "", "", "", "", ""]);
    await sendOtp();
  }

  return (
    <main className="auth-page page-content">
      <section className="auth-card" aria-labelledby="auth-heading">
        <span className="auth-icon" aria-hidden="true">
          <LockKeyhole size={21} strokeWidth={1.7} />
        </span>
        <p className="card-kicker">A QUIETER SPACE, JUST FOR YOU</p>
        <h1 id="auth-heading">Welcome to Stillwater</h1>
        <p className="auth-intro">
          Sign in to keep your reflections together on this device.
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Account action">
          <button
            aria-selected={tab === "signup"}
            className={tab === "signup" ? "auth-tab auth-tab-active" : "auth-tab"}
            disabled={busy}
            onClick={() => selectTab("signup")}
            role="tab"
            type="button"
          >
            Sign Up
          </button>
          <button
            aria-selected={tab === "signin"}
            className={tab === "signin" ? "auth-tab auth-tab-active" : "auth-tab"}
            disabled={busy}
            onClick={() => selectTab("signin")}
            role="tab"
            type="button"
          >
            Sign In
          </button>
        </div>

        {tab === "signin" && !awaitingOtp && (
          <div className="auth-method-switch" aria-label="Sign-in method" role="group">
            <button
              aria-pressed={signInMethod === "password"}
              className={signInMethod === "password" ? "auth-method-active" : ""}
              disabled={busy}
              onClick={() => {
                setSignInMethod("password");
                setNotice(null);
              }}
              type="button"
            >
              Password
            </button>
            <button
              aria-pressed={signInMethod === "otp"}
              className={signInMethod === "otp" ? "auth-method-active" : ""}
              disabled={busy}
              onClick={() => {
                setSignInMethod("otp");
                setNotice(null);
              }}
              type="button"
            >
              One-Time Password
            </button>
          </div>
        )}

        <div className="auth-contact-switch" aria-label="Contact method" role="group">
          <button
            aria-pressed={method === "email"}
            className={method === "email" ? "auth-contact-active" : ""}
            disabled={busy}
            onClick={() => selectMethod("email")}
            type="button"
          >
            <Mail size={15} aria-hidden="true" />
            Email
          </button>
          <button
            aria-pressed={method === "phone"}
            className={method === "phone" ? "auth-contact-active" : ""}
            disabled={busy}
            onClick={() => selectMethod("phone")}
            type="button"
          >
            <Phone size={15} aria-hidden="true" />
            Phone Number
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {!awaitingOtp ? (
            <>
              {method === "email" ? (
                <label className="auth-field">
                  <span>Email address</span>
                  <input
                    autoComplete="email"
                    autoFocus
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    required
                    type="email"
                    value={email}
                  />
                </label>
              ) : (
                <div className="auth-phone-fields">
                  <label className="auth-field auth-country-field">
                    <span>Country code</span>
                    <select
                      onChange={(event) => setCountryCode(event.target.value)}
                      value={countryCode}
                    >
                      {COUNTRY_CODES.map(({ code, name }) => (
                        <option key={code} value={code}>
                          {name} ({code})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="auth-field auth-phone-number-field">
                    <span>Phone number</span>
                    <input
                      autoComplete="tel-national"
                      inputMode="tel"
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="712 345 678"
                      required
                      type="tel"
                      value={phone}
                    />
                  </label>
                </div>
              )}

              {tab === "signup" || signInMethod === "password" ? (
                <label className="auth-field">
                  <span>Password</span>
                  <input
                    autoComplete={tab === "signup" ? "new-password" : "current-password"}
                    minLength={tab === "signup" ? 8 : undefined}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={tab === "signup" ? "At least 8 characters" : "Your password"}
                    required
                    type="password"
                    value={password}
                  />
                </label>
              ) : null}

              {tab === "signup" && (
                <label className="auth-field">
                  <span>Confirm password</span>
                  <input
                    autoComplete="new-password"
                    minLength={8}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Enter your password again"
                    required
                    type="password"
                    value={confirmPassword}
                  />
                </label>
              )}
            </>
          ) : (
            <div className="auth-otp-section">
              <p className="auth-otp-destination">
                Enter the code sent to <strong>{identifier}</strong>.
              </p>
              <div className="otp-inputs" role="group" aria-label="6-digit verification code">
                {Array.from({ length: 6 }, (_, index) => (
                  <input
                    aria-label={`Digit ${index + 1} of 6`}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    autoFocus={index === 0}
                    inputMode="numeric"
                    key={index}
                    maxLength={index === 0 ? 6 : 1}
                    onChange={(event) => handleOtpChange(index, event.target.value)}
                    onKeyDown={(event) => handleOtpKeyDown(index, event.key)}
                    onPaste={handleOtpPaste}
                    ref={(element) => {
                      otpInputs.current[index] = element;
                    }}
                    value={otp[index]}
                  />
                ))}
              </div>
              <div className="auth-otp-actions">
                <button
                  className="auth-text-button"
                  disabled={busy}
                  onClick={() => {
                    setAwaitingOtp(false);
                    setOtp(["", "", "", "", "", ""]);
                    setNotice(null);
                  }}
                  type="button"
                >
                  Use a different {method === "email" ? "email" : "phone number"}
                </button>
                <button
                  className="auth-text-button"
                  disabled={busy}
                  onClick={resendOtp}
                  type="button"
                >
                  Resend code
                </button>
              </div>
            </div>
          )}

          {notice && (
            <div
              className={`auth-toast auth-toast-${notice.kind}`}
              role={notice.kind === "error" ? "alert" : "status"}
            >
              <span>{notice.message}</span>
              {notice.demoOtp && (
                <span className="auth-demo-code">
                  Demo verification code: <strong>{notice.demoOtp}</strong>
                </span>
              )}
            </div>
          )}

          {demoMode && (
            <p className="auth-demo-note">
              Demo mode is active. Codes appear here; use a test password, not a
              real one.
            </p>
          )}

          <button className="auth-submit" disabled={busy} type="submit">
            {busy
              ? "Please wait…"
              : awaitingOtp
                ? tab === "signup"
                  ? "Verify & Create Account"
                  : "Verify & Sign In"
                : tab === "signup" || signInMethod === "otp"
                  ? "Send 6-Digit OTP"
                  : "Sign In"}
            {!busy && <ArrowRight size={16} aria-hidden="true" />}
          </button>
        </form>

        <div className="auth-privacy-note">
          <ShieldCheck size={15} aria-hidden="true" />
          Your reflections remain in this browser, separated by signed-in
          account.
        </div>
        {user && (
          <p className="auth-current-session">
            Currently signed in as {user.email ?? user.phone}.
          </p>
        )}
        <Link className="auth-back-link" href="/">
          Back to Stillwater
        </Link>
      </section>
    </main>
  );
}
