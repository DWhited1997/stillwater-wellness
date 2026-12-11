"use client";

import { useSyncExternalStore } from "react";
import {
  createClient,
  type SupabaseClient,
  type User as SupabaseUser,
} from "@supabase/supabase-js";

export const AUTH_PROFILE_STORAGE_KEY = "stillwater_user";
export const AUTH_CHANGE_EVENT = "stillwater-auth-change";

const DEMO_ACCOUNTS_STORAGE_KEY = "stillwater_demo_accounts";
const DEMO_OTP_LIFETIME_MS = 5 * 60 * 1000;
const PASSWORD_HASH_ITERATIONS = 120_000;

const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
let supabaseUrl: string | undefined;
let supabaseUrlError: string | null = null;

if (rawSupabaseUrl) {
  try {
    supabaseUrl = new URL(rawSupabaseUrl).origin;
  } catch {
    supabaseUrlError =
      "The Supabase URL is invalid. Use a valid absolute project URL.";
  }
}

export type AuthMethod = "email" | "phone";

export interface AuthUser {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  isDemo: boolean;
}

export interface AuthSnapshot {
  user: AuthUser | null;
  ready: boolean;
  error: string | null;
}

export type AuthOperationResult =
  | {
      ok: true;
      requiresVerification?: boolean;
      demoOtp?: string;
    }
  | {
      ok: false;
      error: string;
    };

interface DemoAccount {
  id: string;
  method: AuthMethod;
  identifier: string;
  passwordSalt: string;
  passwordHash: string;
}

interface PendingDemoOtp {
  method: AuthMethod;
  identifier: string;
  purpose: "signup" | "signin";
  code: string;
  expiresAt: number;
  newAccount?: DemoAccount;
}

const SERVER_SNAPSHOT: AuthSnapshot = {
  user: null,
  ready: false,
  error: null,
};

const listeners = new Set<() => void>();
let authSnapshot = SERVER_SNAPSHOT;
let authSynchronizationStarted = false;
let supabaseClient: SupabaseClient | null = null;
let pendingDemoOtp: PendingDemoOtp | null = null;

export function isSupabaseAuthConfigured(): boolean {
  return Boolean((supabaseUrl || supabaseUrlError) && supabaseAnonKey);
}

function getSupabaseClient():
  | { client: SupabaseClient; error: null }
  | { client: null; error: string } {
  if (supabaseUrlError) {
    return { client: null, error: supabaseUrlError };
  }

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      client: null,
      error: "Supabase authentication is not fully configured.",
    };
  }

  try {
    supabaseClient ??= createClient(supabaseUrl, supabaseAnonKey);
    return { client: supabaseClient, error: null };
  } catch (error) {
    return {
      client: null,
      error: getErrorMessage(error, "Supabase could not be initialized."),
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getStoredProfile(): AuthUser | null {
  const storedProfile = window.localStorage.getItem(AUTH_PROFILE_STORAGE_KEY);
  if (storedProfile === null) {
    return null;
  }

  const parsed: unknown = JSON.parse(storedProfile);
  if (
    !isRecord(parsed) ||
    typeof parsed.id !== "string" ||
    !(
      parsed.name === undefined ||
      parsed.name === null ||
      typeof parsed.name === "string"
    ) ||
    !(parsed.email === null || typeof parsed.email === "string") ||
    !(parsed.phone === null || typeof parsed.phone === "string") ||
    typeof parsed.isDemo !== "boolean"
  ) {
    throw new Error("The saved Stillwater profile has an unexpected format.");
  }

  return {
    id: parsed.id,
    name: typeof parsed.name === "string" ? parsed.name : null,
    email: parsed.email,
    phone: parsed.phone,
    isDemo: parsed.isDemo,
  };
}

function storeProfile(user: AuthUser | null): string | null {
  try {
    if (user) {
      window.localStorage.setItem(
        AUTH_PROFILE_STORAGE_KEY,
        JSON.stringify(user),
      );
    } else {
      window.localStorage.removeItem(AUTH_PROFILE_STORAGE_KEY);
    }
    return null;
  } catch {
    return "Your session profile could not be saved in this browser.";
  }
}

function publishAuthSnapshot(
  user: AuthUser | null,
  error: string | null = null,
  persistProfile = true,
): string | null {
  const persistenceError = persistProfile ? storeProfile(user) : null;
  authSnapshot = {
    user,
    ready: true,
    error: error ?? persistenceError,
  };
  listeners.forEach((listener) => listener());
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  return persistenceError;
}

function toAuthUser(user: SupabaseUser): AuthUser {
  const metadata = user.user_metadata;
  const name =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : null;
  return {
    id: user.id,
    name,
    email: user.email ?? null,
    phone: user.phone ?? null,
    isDemo: false,
  };
}

function handleProfileStorageChange(event: StorageEvent) {
  if (
    isSupabaseAuthConfigured() ||
    (event.key !== AUTH_PROFILE_STORAGE_KEY && event.key !== null)
  ) {
    return;
  }

  try {
    publishAuthSnapshot(getStoredProfile(), null, false);
  } catch (error) {
    publishAuthSnapshot(
      null,
      getErrorMessage(error, "The saved profile could not be read."),
      false,
    );
  }
}

function startAuthSynchronization() {
  if (authSynchronizationStarted || typeof window === "undefined") {
    return;
  }
  authSynchronizationStarted = true;
  window.addEventListener("storage", handleProfileStorageChange);

  if (!isSupabaseAuthConfigured()) {
    try {
      publishAuthSnapshot(getStoredProfile(), null, false);
    } catch (error) {
      publishAuthSnapshot(
        null,
        getErrorMessage(error, "The saved profile could not be read."),
        false,
      );
    }
    return;
  }

  const { client, error } = getSupabaseClient();
  if (!client) {
    publishAuthSnapshot(null, error, false);
    return;
  }

  client.auth.onAuthStateChange((_event, session) => {
    publishAuthSnapshot(session ? toAuthUser(session.user) : null);
  });

  void client.auth
    .getSession()
    .then(({ data, error: sessionError }) => {
      if (sessionError) {
        publishAuthSnapshot(
          null,
          "Your Supabase session could not be loaded. Please try signing in again.",
        );
        return;
      }
      publishAuthSnapshot(data.session ? toAuthUser(data.session.user) : null);
    })
    .catch((sessionError: unknown) => {
      publishAuthSnapshot(
        null,
        getErrorMessage(sessionError, "Your Supabase session could not be loaded."),
      );
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  startAuthSynchronization();
  return () => listeners.delete(listener);
}

function getSnapshot(): AuthSnapshot {
  return authSnapshot;
}

function getServerSnapshot(): AuthSnapshot {
  return SERVER_SNAPSHOT;
}

export function useAuthSession(): AuthSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function normalizeIdentifier(method: AuthMethod, identifier: string): string {
  return method === "email" ? identifier.trim().toLowerCase() : identifier.trim();
}

function validateIdentifier(method: AuthMethod, identifier: string): string | null {
  if (method === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
    return "Enter a valid email address.";
  }
  if (method === "phone" && !/^\+[1-9]\d{7,14}$/.test(identifier)) {
    return "Enter a valid phone number with its country code.";
  }
  return null;
}

function isDemoAccount(value: unknown): value is DemoAccount {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.method === "email" || value.method === "phone") &&
    typeof value.identifier === "string" &&
    typeof value.passwordSalt === "string" &&
    typeof value.passwordHash === "string"
  );
}

function readDemoAccounts(): DemoAccount[] {
  const storedAccounts = window.localStorage.getItem(DEMO_ACCOUNTS_STORAGE_KEY);
  if (storedAccounts === null) {
    return [];
  }

  const parsed: unknown = JSON.parse(storedAccounts);
  if (!Array.isArray(parsed) || !parsed.every(isDemoAccount)) {
    throw new Error("Saved demo accounts have an unexpected format.");
  }
  return parsed;
}

function saveDemoAccounts(accounts: DemoAccount[]) {
  window.localStorage.setItem(
    DEMO_ACCOUNTS_STORAGE_KEY,
    JSON.stringify(accounts),
  );
}

function findDemoAccount(
  accounts: DemoAccount[],
  method: AuthMethod,
  identifier: string,
): DemoAccount | undefined {
  const normalized = normalizeIdentifier(method, identifier);
  return accounts.find(
    (account) =>
      account.method === method && account.identifier === normalized,
  );
}

function toDemoUser(account: DemoAccount): AuthUser {
  return {
    id: account.id,
    name: null,
    email: account.method === "email" ? account.identifier : null,
    phone: account.method === "phone" ? account.identifier : null,
    isDemo: true,
  };
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const hash = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: Uint8Array.from(salt.match(/.{2}/g) ?? [], (byte) =>
        Number.parseInt(byte, 16),
      ),
      iterations: PASSWORD_HASH_ITERATIONS,
      hash: "SHA-256",
    },
    key,
    256,
  );
  return toHex(new Uint8Array(hash));
}

function createRandomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

function createOtp(): string {
  const randomValue = new Uint32Array(1);
  crypto.getRandomValues(randomValue);
  return String(randomValue[0] % 1_000_000).padStart(6, "0");
}

function setDemoSession(account: DemoAccount): AuthOperationResult {
  const user = toDemoUser(account);
  const error = storeProfile(user);
  if (!error) {
    publishAuthSnapshot(user, null, false);
  }
  return error ? { ok: false, error } : { ok: true };
}

export async function requestSignUpOtp(input: {
  method: AuthMethod;
  identifier: string;
  password: string;
}): Promise<AuthOperationResult> {
  const identifier = normalizeIdentifier(input.method, input.identifier);
  const identifierError = validateIdentifier(input.method, identifier);
  if (identifierError) {
    return { ok: false, error: identifierError };
  }
  if (input.password.length < 8) {
    return {
      ok: false,
      error: "Choose a password with at least 8 characters.",
    };
  }

  if (isSupabaseAuthConfigured()) {
    const { client, error: clientError } = getSupabaseClient();
    if (!client) {
      return { ok: false, error: clientError };
    }

    try {
      const { data, error } =
        input.method === "email"
          ? await client.auth.signUp({ email: identifier, password: input.password })
          : await client.auth.signUp({ phone: identifier, password: input.password });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (!data.user) {
        return {
          ok: false,
          error: "Supabase did not return an account. Please try again.",
        };
      }
      if (data.session) {
        publishAuthSnapshot(toAuthUser(data.user));
        return { ok: true, requiresVerification: false };
      }
      return { ok: true, requiresVerification: true };
    } catch (error) {
      return {
        ok: false,
        error: getErrorMessage(error, "The verification code could not be sent."),
      };
    }
  }

  try {
    const accounts = readDemoAccounts();
    if (findDemoAccount(accounts, input.method, identifier)) {
      return {
        ok: false,
        error: "An account already exists for this address or phone number.",
      };
    }
    const passwordSalt = createRandomHex(16);
    const passwordHash = await hashPassword(input.password, passwordSalt);
    const newAccount: DemoAccount = {
      id: crypto.randomUUID(),
      method: input.method,
      identifier,
      passwordSalt,
      passwordHash,
    };
    const code = createOtp();
    pendingDemoOtp = {
      method: input.method,
      identifier,
      purpose: "signup",
      code,
      expiresAt: Date.now() + DEMO_OTP_LIFETIME_MS,
      newAccount,
    };
    return { ok: true, requiresVerification: true, demoOtp: code };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, "Demo registration could not be started."),
    };
  }
}

export async function requestSignInOtp(
  method: AuthMethod,
  rawIdentifier: string,
): Promise<AuthOperationResult> {
  const identifier = normalizeIdentifier(method, rawIdentifier);
  const identifierError = validateIdentifier(method, identifier);
  if (identifierError) {
    return { ok: false, error: identifierError };
  }

  if (isSupabaseAuthConfigured()) {
    const { client, error: clientError } = getSupabaseClient();
    if (!client) {
      return { ok: false, error: clientError };
    }

    try {
      const { error } = await client.auth.signInWithOtp(
        method === "email"
          ? { email: identifier, options: { shouldCreateUser: false } }
          : { phone: identifier, options: { shouldCreateUser: false } },
      );
      return error
        ? { ok: false, error: error.message }
        : { ok: true, requiresVerification: true };
    } catch (error) {
      return {
        ok: false,
        error: getErrorMessage(error, "The sign-in code could not be sent."),
      };
    }
  }

  try {
    const account = findDemoAccount(readDemoAccounts(), method, identifier);
    if (!account) {
      return {
        ok: false,
        error: "No demo account was found. Sign up first or check your details.",
      };
    }
    const code = createOtp();
    pendingDemoOtp = {
      method,
      identifier,
      purpose: "signin",
      code,
      expiresAt: Date.now() + DEMO_OTP_LIFETIME_MS,
    };
    return { ok: true, requiresVerification: true, demoOtp: code };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, "Demo sign-in could not be started."),
    };
  }
}

export async function verifyOneTimePassword(input: {
  method: AuthMethod;
  identifier: string;
  code: string;
  purpose: "signup" | "signin";
}): Promise<AuthOperationResult> {
  const identifier = normalizeIdentifier(input.method, input.identifier);
  if (!/^\d{6}$/.test(input.code)) {
    return { ok: false, error: "Enter the 6-digit verification code." };
  }

  if (isSupabaseAuthConfigured()) {
    const { client, error: clientError } = getSupabaseClient();
    if (!client) {
      return { ok: false, error: clientError };
    }

    try {
      const { data, error } =
        input.method === "email"
          ? await client.auth.verifyOtp({
              email: identifier,
              token: input.code,
              type: input.purpose === "signup" ? "signup" : "email",
            })
          : await client.auth.verifyOtp({
              phone: identifier,
              token: input.code,
              type: "sms",
            });
      if (error) {
        return { ok: false, error: error.message };
      }
      const user = data.user ?? data.session?.user;
      if (!user) {
        return {
          ok: false,
          error: "The code was accepted but no signed-in user was returned.",
        };
      }
      publishAuthSnapshot(toAuthUser(user));
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: getErrorMessage(error, "The verification code could not be checked."),
      };
    }
  }

  const pending = pendingDemoOtp;
  if (
    !pending ||
    pending.method !== input.method ||
    pending.identifier !== identifier ||
    pending.purpose !== input.purpose
  ) {
    return { ok: false, error: "Request a new verification code and try again." };
  }
  if (Date.now() > pending.expiresAt) {
    pendingDemoOtp = null;
    return { ok: false, error: "That code has expired. Request a new one." };
  }
  if (pending.code !== input.code) {
    return { ok: false, error: "That code did not match. Please try again." };
  }

  try {
    const accounts = readDemoAccounts();
    const account =
      input.purpose === "signup"
        ? pending.newAccount
        : findDemoAccount(accounts, input.method, identifier);
    if (!account) {
      return {
        ok: false,
        error: "The demo account could not be found. Please start again.",
      };
    }
    if (input.purpose === "signup") {
      if (findDemoAccount(accounts, input.method, identifier)) {
        pendingDemoOtp = null;
        return {
          ok: false,
          error: "An account already exists for this address or phone number.",
        };
      }
      saveDemoAccounts([...accounts, account]);
    }
    pendingDemoOtp = null;
    return setDemoSession(account);
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, "The demo account could not be verified."),
    };
  }
}

export async function signInWithPassword(
  method: AuthMethod,
  rawIdentifier: string,
  password: string,
): Promise<AuthOperationResult> {
  const identifier = normalizeIdentifier(method, rawIdentifier);
  const identifierError = validateIdentifier(method, identifier);
  if (identifierError) {
    return { ok: false, error: identifierError };
  }
  if (!password) {
    return { ok: false, error: "Enter your password." };
  }

  if (isSupabaseAuthConfigured()) {
    const { client, error: clientError } = getSupabaseClient();
    if (!client) {
      return { ok: false, error: clientError };
    }

    try {
      const { data, error } = await client.auth.signInWithPassword(
        method === "email"
          ? { email: identifier, password }
          : { phone: identifier, password },
      );
      if (error) {
        return { ok: false, error: error.message };
      }
      if (!data.user) {
        return {
          ok: false,
          error: "Supabase did not return a signed-in user. Please try again.",
        };
      }
      publishAuthSnapshot(toAuthUser(data.user));
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: getErrorMessage(error, "Password sign-in could not be completed."),
      };
    }
  }

  try {
    const account = findDemoAccount(readDemoAccounts(), method, identifier);
    if (!account) {
      return { ok: false, error: "No demo account was found for those details." };
    }
    const passwordHash = await hashPassword(password, account.passwordSalt);
    if (passwordHash !== account.passwordHash) {
      return { ok: false, error: "The password is incorrect." };
    }
    return setDemoSession(account);
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, "Password sign-in could not be completed."),
    };
  }
}

export async function signOut(): Promise<AuthOperationResult> {
  pendingDemoOtp = null;

  if (isSupabaseAuthConfigured()) {
    const { client, error: clientError } = getSupabaseClient();
    if (!client) {
      return { ok: false, error: clientError };
    }
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        return { ok: false, error: error.message };
      }
      const persistenceError = publishAuthSnapshot(null);
      if (persistenceError) {
        return { ok: false, error: persistenceError };
      }
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: getErrorMessage(error, "Sign out could not be completed."),
      };
    }
  }

  try {
    window.localStorage.removeItem(AUTH_PROFILE_STORAGE_KEY);
    publishAuthSnapshot(null, null, false);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: getErrorMessage(error, "Sign out could not be completed."),
    };
  }
}
