/**
 * K-016 contracts (v0.3 rev1 03 «Регистрация и сессии», 01 §3/§6; owner decisions Q4, Q8).
 *  Account v0.1          — registered user identity: email (verified), preferred UI language. Nothing else is required.
 *  ClientPortfolio v0.1  — the private set of an owner's cases. One personal portfolio per account.
 *  Ownership lives outside M0 Property Record v0.1; Property identity may be shared, portfolio entries never are.
 */
export type UiLang = 'ru' | 'sr' | 'en' | 'he';

export interface Account {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  lang: UiLang;
  createdAt: string;
}

export interface ClientPortfolio {
  id: string;
  /** 'account' today; 'organization' is reserved for the Agency Portal (roadmap, not implemented). */
  ownerType: 'account';
  ownerAccountId: string;
  createdAt: string;
}

export interface PortfolioEntry {
  id: string;
  caseId: string;
  propertyId: string;
  createdAt: string;
  status: string;
  lang: string;
  summary: { type: string | null; area: number | null; city: string | null };
}

/** The signed-in user, resolved on the server from the session cookie. */
export interface SignedIn {
  account: Account;
  portfolio: ClientPortfolio;
  sessionId: string;
}

export interface RequestContext {
  /** Pseudonymous client key (HMAC of the address); used for rate limits, never the raw IP. */
  clientKey: string;
  lang?: UiLang;
}

/**
 * Pluggable identity provider. The built-in EmailLinkAuthProvider implements it today (tests, local dev).
 * A managed provider (recommended: Neon Auth, owner decision O1 pending) can implement the same port.
 * requestSignIn must behave identically for known and unknown emails (no enumeration).
 */
export interface AuthProvider {
  readonly name: string;
  requestSignIn(email: string, ctx: RequestContext): Promise<void>;
  completeSignIn(token: string, lang?: UiLang): Promise<{ sessionToken: string; expiresAt: Date; signedIn: SignedIn }>;
  /** Session lifetime, used for the cookie Max-Age. */
  readonly sessionTtlMs: number;
  getSession(sessionToken: string): Promise<SignedIn | null>;
  signOut(sessionToken: string): Promise<void>;
}

/** Delivers the sign-in link. The link carries the token in the URL fragment. */
export interface AuthMailer {
  readonly name: string;
  sendSignInLink(to: string, link: string, lang: UiLang): Promise<void>;
}

export interface AuthLimits {
  /** sign-in requests per client key per window (over → 429) */
  perClient: number;
  /** sign-in links per email per window (over → silently not sent) */
  perEmail: number;
  windowMs: number;
  linkTtlMs: number;
  sessionTtlMs: number;
}

export const DEFAULT_AUTH_LIMITS: AuthLimits = {
  perClient: 10, perEmail: 3, windowMs: 60 * 60 * 1000, linkTtlMs: 15 * 60 * 1000, sessionTtlMs: 14 * 24 * 60 * 60 * 1000,
};

export class InvalidLinkError extends Error {}
export class AuthRateLimitError extends Error {}
export class AuthNotConfiguredError extends Error {}
