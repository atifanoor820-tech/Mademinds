"use client";

import "../../app/auth.css";
import { useEffect, useState } from "react";
import { loadFonts } from "../home/homeHead";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, EyeOff } from "lucide-react";
import AuthGlobe from "./AuthGlobe";
import { PLAN_REGIONS, planRegionForCountry } from "@commerce-os/shared";
import { COUNTRY_CODES, sortedCountries } from "../../lib/countries";
import { usePricing } from "../../lib/usePricing";
import { apiFetch, extractApiError, setActiveTenantHeaders } from "../../lib/apiClient";
import { useTenant } from "../../lib/tenantContext";

const CURRENCIES = ["PKR", "USD", "AED", "GBP", "EUR", "SAR", "CAD", "AUD", "INR"];
const currencyFor = (country) => PLAN_REGIONS[planRegionForCountry(country)].currency;

const SIGNUP_STEPS = [
  { title: "Your account", desc: "Name, email and password", pct: 50 },
  { title: "Your business", desc: "Name, country and currency", pct: 100 },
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
  // The country decides which plan prices the workspace is billed at, so it starts as the one whose prices the visitor
  // saw on the website and is never guessed: when we don't know it, it stays empty until they choose.
  const { quote } = usePricing();
  const [pickedCountry, setCountryCode] = useState("");
  const [pickedCurrency, setCurrencyCode] = useState("");
  const seenCountry = COUNTRY_CODES.includes(quote?.country) ? quote.country : "";
  const countryCode = pickedCountry || seenCountry;
  const currencyCode = pickedCurrency || currencyFor(countryCode);
  const [timezone, setTimezone] = useState("UTC");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // New-account signup runs in two steps: 0 = your account, 1 = store details
  const [signupStep, setSignupStep] = useState(0);

  const [challengeToken, setChallengeToken] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  // The link in the email brings the code along, so nobody has to paste it.
  const [codeFromLink, setCodeFromLink] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(loadFonts, []);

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
      setCodeFromLink(true);
      setMode("reset");
      // The code opens the account: keep it out of the address bar, history and analytics.
      window.history.replaceState({}, "", window.location.pathname);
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
          throw new Error(extractApiError(data, "We could not add this business. Please try again."));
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
          throw new Error(extractApiError(data, "This link no longer works. Please ask for a new one."));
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
              ? "We could not create your account. Please check the fields."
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
            <p className="cosAuthAsideTitle">Create your account</p>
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
            <p className="cosAuthAsideTitle">{isSignup ? "Add another business" : "Welcome back"}</p>
            <p className="cosAuthAsideDesc">
              {isSignup
                ? "A second business with its own store, team and accounts."
                : "Your orders, products, customers and deliveries on one screen."}
            </p>
          </div>
        )}

        <div className="cosAuthAsideFoot">
          <div className="cosAuthGlobal" aria-hidden="true">
            <AuthGlobe />
          </div>
          <p className="cosAuthGlobalLine">
            <span className="cosAuthLiveDot" aria-hidden="true" /> Open your store from any device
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
              We can&apos;t reach our servers right now. Please try again in a few minutes.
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
                Business: <b style={{ color: "var(--ink)" }}>{tenant.activeWorkspace?.name || "Workspace"}</b> ({tenant.user?.email})
              </p>
              <Link href="/workspace" className="cosAuthSubmit" style={{ textDecoration: "none" }}>
                Open my store <ArrowRight size={15} />
              </Link>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Link href="/signup" className="cosAuthBtnOutline">
                  Add a business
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
              <h1 className="cosAuthHeading">
                {mode === "register"
                  ? isAuthed
                    ? "Add another business"
                    : signupStep === 0
                      ? "Create your account"
                      : "Tell us about your business"
                  : mode === "mfa"
                    ? "Two-factor verification"
                    : mode === "forgot"
                      ? "Reset your password"
                      : mode === "reset"
                        ? "Choose a new password"
                        : "Sign in to MadeMinds"}
              </h1>
              <p className="cosAuthSubheading">
                {mode === "register"
                  ? isAuthed
                    ? `Signed in as ${tenant.user?.email} — add a business and open it right away.`
                    : signupStep === 0
                      ? "The login you will use to run your store."
                      : "You can change the names later in Settings."
                  : mode === "mfa"
                    ? "Enter the 6-digit code from your authenticator app or a recovery code."
                    : mode === "forgot"
                      ? "Enter your email. We send you a link to choose a new password; it works for 30 minutes."
                      : mode === "reset"
                        ? "Choose a new password with at least 10 characters."
                        : "Enter your email and password to open your store."}
              </p>

              <form className="cosAuthForm" onSubmit={handleSubmit}>
                {mode === "register" && (isAuthed || signupStep === 1) && (
                  <>

                    <div className="cosAuthGrid2">
                      <label className="cosAuthLabel">
                        Business name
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
                        Store name, if different (optional)
                        <input
                          className="cosAuthInput"
                          type="text"
                          placeholder="e.g. Northstar Online"
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="cosAuthGrid2">
                      <label className="cosAuthLabel">
                        Currency you sell in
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
                          required
                          onChange={(e) => setCountryCode(e.target.value)}
                        >
                          <option value="" disabled>Choose your country</option>
                          {sortedCountries().map((c) => (
                            <option key={c.code} value={c.code}>{c.name}</option>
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
                      Email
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

                    <div className="cosAuthLabel">
                      <div className="cosAuthLabelRow">
                        <label htmlFor="auth-password">Password</label>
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
                          id="auth-password"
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
                    </div>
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
                    Email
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
                    {codeFromLink ? null : (
                      <label className="cosAuthLabel">
                        Code from the email
                        <input
                          className="cosAuthInput"
                          type="text"
                          required
                          value={resetToken}
                          onChange={(e) => setResetToken(e.target.value)}
                        />
                      </label>
                    )}
                    <div className="cosAuthLabel">
                      <label htmlFor="auth-new-password">New password (at least 10 characters)</label>
                      <div className="cosAuthInputWrap">
                        <input
                          autoFocus
                          id="auth-new-password"
                          autoComplete="new-password"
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
                    </div>
                  </>
                )}

                {notice && <div className="cosAuthNotice" role="status">{notice}</div>}
                {error && <div className="cosAuthError" role="alert">{error}</div>}

                <button type="submit" className="cosAuthSubmit" disabled={loading}>
                  {loading
                    ? "Please wait..."
                    : mode === "register"
                      ? stepFlow && signupStep === 0
                        ? "Continue"
                        : isAuthed ? "Add business" : "Create my account"
                      : mode === "mfa"
                        ? "Verify & sign in"
                        : mode === "forgot"
                          ? "Email me the link"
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
                    <p>
                      No store yet?{" "}
                      <Link href="/start" className="cosAuthLinkBtn">
                        Get a demo call
                      </Link>
                    </p>
                    Need a login for your store?{" "}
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
                        Create an account
                      </button>
                    ) : (
                      <Link href="/signup" className="cosAuthLinkBtn">
                        Create an account
                      </Link>
                    )}
                  </>
                ) : mode === "register" && !isAuthed ? (
                  <>
                    <p>
                      Want us to build your store?{" "}
                      <Link href="/start" className="cosAuthLinkBtn">
                        Get a demo call
                      </Link>
                    </p>
                    Already have an account?{" "}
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
                    ← Back ({tenant.activeWorkspace?.name})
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
