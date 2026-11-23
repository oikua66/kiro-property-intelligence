/**
 * K-016 contracts, v0.2 (K-018, 2026-11-20): sign-in by Neon Auth email OTP; several portfolios per account (O11).
 *  Account v0.2          — one person: Neon Auth user id, verified e-mail, preferred UI language. Nothing else is required.
 *  ClientPortfolio v0.2  — a private set of cases with one owner: an account (now) or an organization workspace (roadmap).
 *  Ownership lives outside M0 Property Record v0.1; Property identity may be shared, portfolio entries never are.
 */
export type UiLang = 'ru' | 'sr' | 'en' | 'he';

export interface Account {
  id: string;
  authUserId: string;
  email: string;
  emailVerifiedAt: string | null;
  lang: UiLang;
  createdAt: string;
}

export interface ClientPortfolio {
  id: string;
  /** 'workspace' is reserved for the Agency Portal (roadmap, O11); no code path creates it yet. */
  ownerType: 'account' | 'workspace';
  ownerAccountId: string | null;
  name: string;
  isDefault: boolean;
  createdAt: string;
}

export interface PortfolioEntry {
  id: string;
  portfolioId: string;
  caseId: string;
  propertyId: string;
  createdAt: string;
  status: string;
  lang: string;
  summary: { type: string | null; area: number | null; city: string | null };
}

/** The signed-in user, resolved on the server from the Neon Auth session. `portfolio` is the default personal one. */
export interface SignedIn {
  account: Account;
  portfolio: ClientPortfolio;
  portfolios: ClientPortfolio[];
}

export interface RequestContext {
  /** Pseudonymous client key (HMAC of the address); used for rate limits, never the raw IP. */
  clientKey: string;
  lang?: UiLang;
}

/** A verified identity as reported by the auth service (Neon Auth). */
export interface VerifiedIdentity { authUserId: string; email: string; emailVerified: boolean }

/**
 * Identity provider port. NeonAuthOtpProvider implements it (email -> 6-digit code -> session); codes and sessions
 * live in the provider, the app keeps no copy. Cookies are the provider's own session cookies, passed through.
 */
export interface AuthProvider {
  readonly name: string;
  /** Sends a 6-digit code. Answers the same way whether or not an account exists. */
  sendCode(email: string, ctx: RequestContext): Promise<void>;
  /** Checks the code; on success returns the identity and the session cookies to set in the browser. */
  verifyCode(email: string, code: string): Promise<{ identity: VerifiedIdentity; setCookies: string[] }>;
  /** Identity of the session carried by the request cookies, or null. */
  getIdentity(cookieHeader: string): Promise<VerifiedIdentity | null>;
  /** Ends the session; returns cookies that clear it. */
  signOut(cookieHeader: string): Promise<string[]>;
}

export class InvalidCodeError extends Error {}
export class ExpiredCodeError extends Error {}
export class TooManyAttemptsError extends Error {}
export class AuthRateLimitError extends Error {}
export class AuthUnavailableError extends Error {}
