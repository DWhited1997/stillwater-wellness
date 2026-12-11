"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut, useAuthSession } from "../lib/auth";

export default function AccountStatus() {
  const { user, ready, error: sessionError } = useAuthSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSignOut() {
    setBusy(true);
    setError("");
    const result = await signOut();
    if (!result.ok) {
      setError(result.error);
    }
    setBusy(false);
  }

  if (!ready) {
    return <span className="account-status account-status-loading" aria-hidden="true" />;
  }

  if (!user) {
    return (
      <div className="account-status">
        <Link className="account-sign-in" href="/auth">
          Sign In
        </Link>
        {(error || sessionError) && (
          <span className="account-status-error" role="alert">
            {error || sessionError}
          </span>
        )}
      </div>
    );
  }

  const identity = user.email ?? user.phone ?? "Stillwater account";

  return (
    <div className="account-status">
      <span className="account-user-badge" title={identity}>
        {identity}
      </span>
      <button
        className="account-sign-out"
        disabled={busy}
        onClick={handleSignOut}
        type="button"
      >
        {busy ? "Signing out…" : "Sign Out"}
      </button>
      {error && (
        <span className="account-status-error" role="alert">
          {error}
        </span>
      )}
      {!error && sessionError && (
        <span className="account-status-error" role="alert">
          {sessionError}
        </span>
      )}
    </div>
  );
}
