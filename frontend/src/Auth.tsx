import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";

type Mode = "login" | "signup";

type Props = {
  onBack: () => void;
};

function modeFromHash(): Mode {
  return window.location.hash.slice(1) === "signup" ? "signup" : "login";
}

function Auth({ onBack }: Props) {
  const [mode, setMode] = useState<Mode>(modeFromHash);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
  }

  function setAuthMode(next: Mode) {
    window.location.hash = next;
    setMode(next);
  }

  const isLogin = mode === "login";

  return (
    <div className="auth">
      <button type="button" className="auth-back" onClick={onBack}>
        <ArrowLeft size={18} strokeWidth={2} aria-hidden />
        Back
      </button>

      <img
        className="auth-logo"
        src="/preen-logo.png"
        alt=""
        width={419}
        height={281}
      />
      <h1 className="auth-title">{isLogin ? "Log in" : "Sign up"}</h1>
      <p className="auth-sub">
        {isLogin
          ? "Welcome back. blah blah blah."
          : "Template only blah blah blah."}
      </p>

      <div className="auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={isLogin}
          className={isLogin ? "auth-tab active" : "auth-tab"}
          onClick={() => setAuthMode("login")}
        >
          Log in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isLogin}
          className={!isLogin ? "auth-tab active" : "auth-tab"}
          onClick={() => setAuthMode("signup")}
        >
          Sign up
        </button>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label className="field">
          <span>Password</span>
          <span className="password-wrap">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              required
            />
            <button
              type="button"
              className="password-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {!isLogin && (
          <label className="field">
            <span>Confirm password</span>
            <span className="password-wrap">
              <input
                name="confirm"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={
                  showConfirm
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                onClick={() => setShowConfirm((v) => !v)}
              >
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
        )}
        <button type="submit" className="btn auth-submit">
          {isLogin ? "Log in" : "Sign up"}
        </button>
      </form>
    </div>
  );
}

export default Auth;
