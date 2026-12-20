"use client";

import "../../app/auth.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, EyeOff } from "lucide-react";
import AuthGlobe from "./AuthGlobe";
import { apiFetch, extractApiError, setActiveTenantHeaders } from "../../lib/apiClient";
import { useTenant } from "../../lib/tenantContext";

const CURRENCIES = ["PKR", "USD", "AED", "GBP", "EUR", "SAR", "CAD", "AUD", "INR"];
const COUNTRIES = [
  { code: "PK", label: "Pakistan (PK)" },
  { code: "US", label: "United States (US)" },
  { code: "AE", label: "United Arab Emirates (AE)" },
  { code: "GB", label: "United Kingdom (GB)" },
  { code: "SA", label: "Saudi Arabia (SA)" },
  { code: "CA", label: "Canada (CA)" },
  { code: "AU", label: "Australia (AU)" },
  { code: "DE", label: "Germany (DE)" },
];

const SIGNUP_STEPS = [
  { title: "Your account", desc: "Name, email and password", pct: 50 },
  { title: "Store details", desc: "Brand, currency and country", pct: 100 },
];

function BrandMark() {
  return (
    <span className="cosAuthBrandMark" aria-hidden="true" style={{ background: "transparent", boxShadow: "none", padding: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mark.webp" alt="MadeMinds" width={30} height={30} style={{ width: 30, height: 30, borderRadius: 8, objectFit: "cover" }} />
    </span>
  );
}

/**
 * Unified, Figma-grade Authentication & Workspace Creation Portal.
 * Used by `/login`, `/signup`, and as the unauthenticated gate for `/workspace` and sub-routes.
 */
export default function AuthPortal({ initialMode = "login", stayOnRoute = false }) {
  const tenant = useTenant();
  const isAuthed = Boolean(tenant?.authenticated);

  const [mode, setMode] = useState(initialMode); // "login" | "register" | "mfa" | "forgot" | "reset"
  const [name, setName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [currencyCode, setCurrencyCode] = useState("PKR");
  const [countryCode, setCountryCode] = useState("PK");
  const [timezone, setTimezone] = useState("UTC");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // New-account signup runs in two steps: 0 = your account, 1 = store details
  const [signupStep, setSignupStep] = useState(0);

  const [challengeToken, setChallengeToken] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setSignupStep(0);
  }, [initialMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("resetToken");
    if (token) {
      setResetToken(token);
      setMode("reset");
    }
  }, []);

  function completeAuthRedirect() {
    if (stayOnRoute) {
      window.location.reload();
      return;
    }
    window.location.href = "/workspace";
  }

  async function handleSignOut() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      setActiveTenantHeaders({ workspaceId: "", storeId: "" });
      await apiFetch("/api/v1/auth/logout", { method: "POST" });
      await tenant?.refreshContext?.();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setNotice("");

    // Step 1 of signup only collects the account; move on to store details.
    if (mode === "register" && !isAuthed && signupStep === 0) {
      setSignupStep(1);
      return;
    }

    setLoading(true);

    try {
      // Signed-in user creating an additional brand workspace from /signup
      if (isAuthed && mode === "register") {
        const res = await apiFetch("/api/v1/workspaces", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: workspaceName.trim(),
            storeName: storeName.trim() || undefined,
            defaultCurrency: currencyCode,
            countryCode,
            timezone: timezone || "UTC",
            activate: true,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(extractApiError(data, "Unable to create workspace."));
        }
        window.location.href = "/workspace";
        return;
      }

      if (mode === "mfa") {
        setActiveTenantHeaders({ workspaceId: "", storeId: "" });
        const res = await apiFetch("/api/v1/auth/2fa/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            challengeToken,
            code: totpCode.trim(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(extractApiError(data, "Invalid authenticator or recovery code."));
        }
        completeAuthRedirect();
        return;
      }

      if (mode === "forgot") {
        const res = await apiFetch("/api/v1/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(extractApiError(data, "Unable to process password reset request."));
        }
        setNotice(
          data.message ||
            "If an account exists for this email, password reset instructions have been sent.",
        );
        return;
      }

      if (mode === "reset") {
        const res = await apiFetch("/api/v1/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: resetToken.trim(),
            newPassword,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(extractApiError(data, "Password reset failed. Request a fresh link."));
        }
        setNotice(data.message || "Password updated. You can now sign in.");
        setNewPassword("");
        setResetToken("");
        if (typeof window !== "undefined") {
          window.history.replaceState({}, "", window.location.pathname || "/login");
        }
        setMode("login");
        return;
      }

      setActiveTenantHeaders({ workspaceId: "", storeId: "" });
      const endpoint = mode === "register" ? "/api/v1/auth/register" : "/api/v1/auth/login";
      const payload =
        mode === "register"
          ? {
              name: name.trim(),
              workspaceName: workspaceName.trim(),
              storeName: storeName.trim() || undefined,
              currencyCode,
              countryCode,
              email: email.trim(),
              password,
            }
          : { email: email.trim(), password };

      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          extractApiError(
            data,
            mode === "register"
              ? "Could not create your workspace. Check the fields below."
              : "Invalid email or password.",
          ),
        );
      }

      if (data.requires2fa && data.challengeToken) {
        setChallengeToken(data.challengeToken);
        setTotpCode("");
        setPassword("");
        setMode("mfa");
        return;
      }

      completeAuthRedirect();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
      if (mode === "login") setPassword("");
    } finally {
      setLoading(false);
    }
  }

  const isSignup = mode === "register";
  const passwordValid = password.length >= 10;
  const passStrength = !password
    ? 0
    : Math.min(
        4,
        (password.length >= 10 ? 1 : 0) +
          (/[A-Z]/.test(password) && /[a-z]/.test(password) ? 1 : 0) +
          (/\d/.test(password) ? 1 : 0) +
          (/[^A-Za-z0-9]/.test(password) ? 1 : 0),
      ) || 1;

  const stepFlow = isSignup && !isAuthed;
  const accountFilled =
    (name.trim().length >= 2 ? 1 : 0) + (/^\S+@\S+\.\S+$/.test(email.trim()) ? 1 : 0) + (passwordValid ? 1 : 0);
  const progress = !stepFlow
    ? 0
    : signupStep === 0
      ? Math.round((accountFilled / 3) * 50)
      : 50 + (workspaceName.trim().length >= 2 ? 40 : 0) + (storeName.trim() ? 10 : 0);

  return (
    <div className="cosAuthRoot">
      {/* ==================== LEFT PANEL: minimal progress rail ==================== */}
      <aside className="cosAuthAside">
        <Link href="/" className="cosAuthBrand">
          <BrandMark />
          <span className="cosAuthBrandName">MadeMinds</span>
        </Link>

        {stepFlow ? (
          <div className="cosAuthAsideBody">
            <h1 className="cosAuthAsideTitle">Create your store</h1>
            <p className="cosAuthProgressText">{progress}% complete</p>
            <div className="cosAuthProgressBar" aria-hidden="true">
              <span style={{ width: `${progress}%` }} />
            </div>

            <ol className="cosAuthStepper">
              {SIGNUP_STEPS.map((step, i) => {
                const state = i < signupStep ? "done" : i === signupStep ? "active" : "todo";
                return (
                  <li key={step.title} className={`cosAuthStep cosAuthStep--${state}`} aria-current={state === "active" ? "step" : undefined}>
                    <span className="cosAuthStepDot">{state === "done" ? <Check size={13} strokeWidth={3} /> : null}</span>
                    <div className="cosAuthStepText">
                      <b>{step.title}</b>
                      <span>{step.desc}</span>
                    </div>
                    <em>{step.pct}%</em>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="cosAuthAsideBody">
            <h1 className="cosAuthAsideTitle">{isSignup ? "Add a workspace" : "Welcome back"}</h1>
            <p className="cosAuthAsideDesc">
              {isSignup
                ? "Launch another brand with its own store, team and finances."
                : "Orders, inventory, couriers and payouts — all in one place."}
            </p>
          </div>
        )}

        <div className="cosAuthAsideFoot">
          <div className="cosAuthGlobal" aria-hidden="true">
            <AuthGlobe />
          </div>
          <p className="cosAuthGlobalLine">
            <span className="cosAuthLiveDot" aria-hidden="true" /> Your store is globally accessible
          </p>
          <Link href="/" className="cosAuthAsideBack">
            <ArrowLeft size={15} /> Back to website
          </Link>
        </div>
      </aside>

      {/* ==================== RIGHT FORM PANEL ==================== */}
      <main className="cosAuthMain">
        <div className="cosAuthMobileHeader">
          <Link href="/" className="cosAuthBrand">
            <BrandMark />
            <span className="cosAuthBrandName">MadeMinds</span>
          </Link>
          <Link href="/" className="cosAuthBackLink">
            <ArrowLeft size={14} /> Website
          </Link>
        </div>

        <div className="cosAuthFormBox">
          {tenant?.apiOffline && (
            <div className="cosAuthError" style={{ marginBottom: 18 }}>
              Backend API is currently unreachable on port 4000. Start the API server to sign in or
              create a workspace.
            </div>
          )}

          {/* Already authenticated view on /login */}
          {isAuthed && mode === "login" && !stayOnRoute ? (
            <div className="cosAuthSignedInCard">
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 15 }}>
                <CheckCircle2 size={18} style={{ color: "var(--brand)" }} />
                Signed in as {tenant.user?.name || tenant.user?.email}
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--muted)" }}>
                Active workspace: <b style={{ color: "var(--ink)" }}>{tenant.activeWorkspace?.name || "Workspace"}</b> ({tenant.user?.email})
              </p>
              <Link href="/workspace" className="cosAuthSubmit" style={{ textDecoration: "none" }}>
                Continue to Workspace <ArrowRight size={15} />
              </Link>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Link href="/signup" className="cosAuthBtnOutline">
                  New Workspace
                </Link>
                <button
                  type="button"
                  className="cosAuthBtnOutline"
                  onClick={handleSignOut}
                  disabled={loggingOut}
                >
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </button>
              </div>
            </div>
          ) : (
            <>
              {stepFlow && (
                <span className="cosAuthStepTag">Step {signupStep + 1} of {SIGNUP_STEPS.length}</span>
              )}
              <h2 className="cosAuthHeading">
                {mode === "register"
                  ? isAuthed
                    ? "Create another workspace"
                    : signupStep === 0
                      ? "Let’s get started"
                      : "Tell us about your store"
                  : mode === "mfa"
                    ? "Two-factor verification"
                    : mode === "forgot"
                      ? "Reset your password"
                      : mode === "reset"
                        ? "Choose a new password"
                        : "Sign in to MadeMinds"}
              </h2>
              <p className="cosAuthSubheading">
                {mode === "register"
                  ? isAuthed
                    ? `Signed in as ${tenant.user?.email} — add a new brand workspace and open it immediately.`
                    : signupStep === 0
                      ? "Create your account — it takes less than a minute."
                      : "Your brand and store basics. You can change these later in Settings."
                  : mode === "mfa"
                    ? "Enter the 6-digit code from your authenticator app or a recovery code."
                    : mode === "forgot"
                      ? "Enter your account email and we will send password reset instructions."
                      : mode === "reset"
                        ? "Enter your reset token and choose a strong new password."
                        : "Enter your work email and password to open your workspace."}
              </p>

              <form className="cosAuthForm" onSubmit={handleSubmit}>
                {mode === "register" && (isAuthed || signupStep === 1) && (
                  <>

                    <div className="cosAuthGrid2">
                      <label className="cosAuthLabel">
                        Workspace / brand name
                        <input
                          autoFocus
                          className="cosAuthInput"
                          type="text"
                          required
                          minLength={2}
                          placeholder="e.g. Northstar Apparel"
                          value={workspaceName}
                          onChange={(e) => setWorkspaceName(e.target.value)}
                        />
                      </label>

                      <label className="cosAuthLabel">
                        Primary store (optional)
                        <input
                          className="cosAuthInput"
                          type="text"
                          placeholder="Flagship Store"
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="cosAuthGrid2">
                      <label className="cosAuthLabel">
                        Base currency
                        <select
                          className="cosAuthSelect"
                          value={currencyCode}
                          onChange={(e) => setCurrencyCode(e.target.value)}
                        >
                          {CURRENCIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </label>

                      <label className="cosAuthLabel">
                        Country
                        <select
                          className="cosAuthSelect"
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                        >
                          {COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>{c.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {isAuthed && (
                      <label className="cosAuthLabel">
                        Timezone
                        <input
                          className="cosAuthInput"
                          type="text"
                          value={timezone}
                          onChange={(e) => setTimezone(e.target.value)}
                          placeholder="UTC / Asia/Karachi"
                        />
                      </label>
                    )}
                  </>
                )}

                {((mode === "login") || (mode === "register" && !isAuthed && signupStep === 0)) && (
                  <>
                    {mode === "register" && (
                      <>
                        <label className="cosAuthLabel">
                          Your full name
                          <input
                            autoFocus
                            className="cosAuthInput"
                            type="text"
                            required
                            minLength={2}
                            autoComplete="name"
                            placeholder="e.g. Usman Tariq"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                          />
                        </label>
                      </>
                    )}
                    <label className="cosAuthLabel">
                      Work email
                      <input
                        autoFocus={mode === "login"}
                        className="cosAuthInput"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@brand.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>

                    <label className="cosAuthLabel">
                      <div className="cosAuthLabelRow">
                        <span>Password</span>
                        {mode === "login" && (
                          <button
                            type="button"
                            className="cosAuthLinkBtn"
                            onClick={() => {
                              setMode("forgot");
                              setError("");
                              setNotice("");
                            }}
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="cosAuthInputWrap">
                        <input
                          className="cosAuthInput cosAuthInputWithBtn"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete={mode === "register" ? "new-password" : "current-password"}
                          minLength={mode === "register" ? 10 : 1}
                          placeholder={mode === "register" ? "Minimum 10 characters" : "Enter your password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          className="cosAuthEyeBtn"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          onClick={() => setShowPassword((v) => !v)}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      {mode === "register" && (
                        <>
                          <div className="cosAuthMeter" aria-hidden="true">
                            {[0, 1, 2, 3].map((i) => (
                              <span key={i} className={i < passStrength ? `cosAuthMeterOn s${passStrength}` : ""} />
                            ))}
                          </div>
                          <div className="cosAuthPassHint">
                            <span>
                              {passwordValid
                                ? ["", "Weak", "Fair", "Good", "Strong"][passStrength]
                                : "At least 10 characters"}
                            </span>
                            <span className={passwordValid ? "cosAuthPassOk" : ""}>
                              {passwordValid ? <CheckCircle2 size={13} /> : `${password.length} / 10`}
                            </span>
                          </div>
                        </>
                      )}
                    </label>
                  </>
                )}

                {mode === "mfa" && (
                  <label className="cosAuthLabel">
                    Authenticator or recovery code
                    <input
                      autoFocus
                      className="cosAuthInput"
                      type="text"
                      required
                      autoComplete="one-time-code"
                      placeholder="123456 or XXXXX-XXXXX"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                    />
                  </label>
                )}

                {mode === "forgot" && (
                  <label className="cosAuthLabel">
                    Work email
                    <input
                      autoFocus
                      className="cosAuthInput"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@brand.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                )}

                {mode === "reset" && (
                  <>
                    <label className="cosAuthLabel">
                      Reset token
                      <input
                        className="cosAuthInput"
                        type="text"
                        required
                        placeholder="Paste reset token"
                        value={resetToken}
                        onChange={(e) => setResetToken(e.target.value)}
                      />
                    </label>
                    <label className="cosAuthLabel">
                      New password (min 10 characters)
                      <div className="cosAuthInputWrap">
                        <input
                          autoFocus
                          className="cosAuthInput cosAuthInputWithBtn"
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={10}
                          placeholder="Choose a strong password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          className="cosAuthEyeBtn"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          onClick={() => setShowPassword((v) => !v)}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </label>
                  </>
                )}

                {notice && <div className="cosAuthNotice">{notice}</div>}
                {error && <div className="cosAuthError">{error}</div>}

                <button type="submit" className="cosAuthSubmit" disabled={loading}>
                  {loading
                    ? "Please wait..."
                    : mode === "register"
                      ? stepFlow && signupStep === 0
                        ? "Continue"
                        : "Create workspace & enter"
                      : mode === "mfa"
                        ? "Verify & sign in"
                        : mode === "forgot"
                          ? "Send reset instructions"
                          : mode === "reset"
                            ? "Update password"
                            : "Sign in"}
                  {!loading && <ArrowRight size={15} />}
                </button>

                {stepFlow && signupStep === 1 && (
                  <button
                    type="button"
                    className="cosAuthBtnOutline"
                    onClick={() => {
                      setSignupStep(0);
                      setError("");
                    }}
                  >
                    <ArrowLeft size={14} /> Back
                  </button>
                )}

                {(mode === "mfa" || mode === "forgot" || mode === "reset") && (
                  <button
                    type="button"
                    className="cosAuthBtnOutline"
                    onClick={() => {
                      setMode("login");
                      setChallengeToken("");
                      setTotpCode("");
                      setError("");
                      setNotice("");
                    }}
                  >
                    <ArrowLeft size={14} /> Back to sign in
                  </button>
                )}
              </form>

              <div className="cosAuthFooterLine">
                {mode === "login" ? (
                  <>
                    New to MadeMinds?{" "}
                    {stayOnRoute ? (
                      <button
                        type="button"
                        className="cosAuthLinkBtn"
                        onClick={() => {
                          setMode("register");
                          setError("");
                          setNotice("");
                        }}
                      >
                        Create a workspace
                      </button>
                    ) : (
                      <Link href="/signup" className="cosAuthLinkBtn">
                        Create a workspace
                      </Link>
                    )}
                  </>
                ) : mode === "register" && !isAuthed ? (
                  <>
                    Already have a workspace?{" "}
                    {stayOnRoute ? (
                      <button
                        type="button"
                        className="cosAuthLinkBtn"
                        onClick={() => {
                          setMode("login");
                          setError("");
                          setNotice("");
                        }}
                      >
                        Sign in
                      </button>
                    ) : (
                      <Link href="/login" className="cosAuthLinkBtn">
                        Sign in
                      </Link>
                    )}
                  </>
                ) : mode === "register" && isAuthed ? (
                  <Link href="/workspace" className="cosAuthLinkBtn">
                    ← Return to active workspace ({tenant.activeWorkspace?.name})
                  </Link>
                ) : null}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
