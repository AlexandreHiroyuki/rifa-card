import { randomBytes } from "node:crypto";
import { env } from "../env.js";

const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_USER_URL = "https://api.github.com/user";

export type GitHubUser = {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string | null;
};

/** CSRF `state` for the OAuth authorization request. */
export function generateOAuthState(): string {
  return randomBytes(32).toString("hex");
}

export function createGitHubAuthorizationURL(state: string): URL {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", env.githubClientId);
  url.searchParams.set("redirect_uri", env.githubRedirectUri);
  url.searchParams.set("state", state);
  // Public profile is enough for login + allowlist; no scopes required.
  return url;
}

export async function exchangeGitHubCode(code: string): Promise<string> {
  const res = await fetch(GITHUB_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": "rifa-card",
    },
    body: JSON.stringify({
      client_id: env.githubClientId,
      client_secret: env.githubClientSecret,
      code,
      redirect_uri: env.githubRedirectUri,
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub token exchange failed: ${res.status}`);
  }

  const data = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!data.access_token) {
    throw new Error(
      data.error_description || data.error || "GitHub não retornou access_token",
    );
  }

  return data.access_token;
}

export async function fetchGitHubUser(accessToken: string): Promise<GitHubUser> {
  const res = await fetch(GITHUB_USER_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "rifa-card",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub /user failed: ${res.status}`);
  }
  const data = (await res.json()) as GitHubUser;
  if (typeof data.id !== "number" || typeof data.login !== "string") {
    throw new Error("GitHub /user response inválida");
  }
  return data;
}

export function isGitHubLoginAllowed(login: string): boolean {
  const allowed = env.githubAllowedLogins;
  if (allowed.length === 0) return false;
  const normalized = login.trim().toLowerCase();
  return allowed.some((entry) => entry === normalized);
}
