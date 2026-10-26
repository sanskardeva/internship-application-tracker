import { GoogleSheetsApiError, GoogleSheetsClient } from "../sheets/api";

declare const __EDGE_OAUTH_CLIENT_ID__: string;

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";

type TokenResult = string | { token?: string };

export interface IdentityApi {
  getAuthToken?: (details: { interactive: boolean }) => Promise<TokenResult>;
  launchWebAuthFlow?: (details: { url: string; interactive: boolean }) => Promise<string | undefined>;
  getRedirectURL?: (path?: string) => string;
  removeCachedAuthToken?: (details: { token: string }) => Promise<void>;
  clearAllCachedAuthTokens?: () => Promise<void>;
}

export interface AuthEnvironment {
  identity: IdentityApi;
  manifest: () => { oauth2?: { client_id?: string } };
  edgeClientId: string;
  createState: () => string;
}

export type AuthProvider = "chrome" | "web";

interface AccessToken {
  token: string;
  provider: AuthProvider;
}

function chromeClientId(environment: AuthEnvironment): string {
  return environment.manifest().oauth2?.client_id?.trim() ?? "";
}

function unsupported(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /not supported|not implemented|unsupported/i.test(message);
}

function buildGoogleAuthorizationUrl(clientId: string, redirectUri: string, state: string, selectAccount: boolean): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "token",
    scope: SHEETS_SCOPE,
    state,
    include_granted_scopes: "true"
  }).toString();
  if (selectAccount) url.searchParams.set("prompt", "select_account");
  return url.toString();
}

function accessTokenFromRedirect(redirect: string, expectedRedirect: string, expectedState: string): string {
  const returned = new URL(redirect);
  const expected = new URL(expectedRedirect);
  if (returned.origin !== expected.origin || returned.pathname !== expected.pathname) {
    throw new Error("Google OAuth returned an unexpected redirect URL.");
  }

  const values = new URLSearchParams(returned.hash.startsWith("#") ? returned.hash.slice(1) : returned.hash);
  if (values.get("state") !== expectedState) throw new Error("Google OAuth state validation failed. Please try connecting again.");
  const authError = values.get("error");
  if (authError) throw new Error(`Google authorization failed: ${authError}.`);
  if (values.get("token_type")?.toLocaleLowerCase() !== "bearer") throw new Error("Google OAuth did not return a bearer access token.");
  const grantedScopes = new Set((values.get("scope") ?? "").split(" ").filter(Boolean));
  if (!grantedScopes.has(SHEETS_SCOPE)) throw new Error("Google did not grant Google Sheets access.");
  const token = values.get("access_token");
  if (!token) throw new Error("Google did not return an access token.");
  return token;
}

export function createGoogleAuthenticator(environment: AuthEnvironment) {
  const canUseChrome = (): boolean => Boolean(chromeClientId(environment) && typeof environment.identity.getAuthToken === "function");
  const canUseWeb = (): boolean => Boolean(environment.edgeClientId && typeof environment.identity.launchWebAuthFlow === "function" && typeof environment.identity.getRedirectURL === "function");

  async function webToken(interactive: boolean, selectAccount: boolean): Promise<AccessToken> {
    if (!canUseWeb()) throw new Error("Google OAuth is not configured for this browser. Add edgeClientId to oauth.local.json, rebuild, and reload the extension.");
    const redirectUri = environment.identity.getRedirectURL!("google-oauth");
    const state = environment.createState();
    const redirect = await environment.identity.launchWebAuthFlow!({
      url: buildGoogleAuthorizationUrl(environment.edgeClientId, redirectUri, state, selectAccount), interactive
    });
    if (!redirect) throw new Error("Google authorization did not return a redirect URL.");
    return { token: accessTokenFromRedirect(redirect, redirectUri, state), provider: "web" };
  }

  return {
    configured: (): boolean => canUseChrome() || canUseWeb(),
    provider: (): AuthProvider | undefined => canUseChrome() ? "chrome" : canUseWeb() ? "web" : undefined,
    getToken: async (interactive: boolean, selectAccount = false): Promise<AccessToken> => {
      if (canUseChrome()) {
        try {
          const result = await environment.identity.getAuthToken!({ interactive });
          const token = typeof result === "string" ? result : result.token;
          if (!token) throw new Error("Google did not return an access token.");
          return { token, provider: "chrome" };
        } catch (error) {
          if (!unsupported(error) || !canUseWeb()) throw error;
        }
      }
      return webToken(interactive, selectAccount);
    },
    invalidateChromeToken: async (token: AccessToken): Promise<void> => {
      if (token.provider === "chrome" && typeof environment.identity.removeCachedAuthToken === "function") {
        await environment.identity.removeCachedAuthToken({ token: token.token });
      }
    },
    disconnect: async (): Promise<void> => {
      if (typeof environment.identity.clearAllCachedAuthTokens === "function") {
        await environment.identity.clearAllCachedAuthTokens();
      }
    }
  };
}

function runtimeEdgeClientId(): string {
  return typeof __EDGE_OAUTH_CLIENT_ID__ === "string" ? __EDGE_OAUTH_CLIENT_ID__ : "";
}

function runtimeAuthenticator() {
  return createGoogleAuthenticator({
    identity: chrome.identity as unknown as IdentityApi,
    manifest: () => chrome.runtime.getManifest() as { oauth2?: { client_id?: string } },
    edgeClientId: runtimeEdgeClientId(),
    createState: () => globalThis.crypto.randomUUID()
  });
}

export function hasOAuthConfiguration(): boolean {
  return runtimeAuthenticator().configured();
}

export async function withGoogleSheetsClient<T>(interactive: boolean, operation: (client: GoogleSheetsClient) => Promise<T>, selectAccount = false): Promise<T> {
  const authenticator = runtimeAuthenticator();
  let accessToken = await authenticator.getToken(interactive, selectAccount);
  try {
    return await operation(new GoogleSheetsClient(accessToken.token));
  } catch (error) {
    if (!(error instanceof GoogleSheetsApiError) || error.status !== 401) throw error;
    await authenticator.invalidateChromeToken(accessToken);
    accessToken = await authenticator.getToken(interactive);
    return operation(new GoogleSheetsClient(accessToken.token));
  }
}

export async function disconnectGoogle(): Promise<void> {
  await runtimeAuthenticator().disconnect();
}
