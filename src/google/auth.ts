import { GoogleSheetsApiError, GoogleSheetsClient } from "../sheets/api";

export function hasOAuthConfiguration(): boolean {
  const manifest = chrome.runtime.getManifest() as chrome.runtime.Manifest & { oauth2?: { client_id?: string; scopes?: string[] } };
  return Boolean(manifest.oauth2?.client_id);
}

async function authToken(interactive: boolean): Promise<string> {
  if (!hasOAuthConfiguration()) {
    throw new Error("Google OAuth is not configured. Add oauth.local.json, rebuild, and reload the extension.");
  }
  const result = await chrome.identity.getAuthToken({ interactive });
  const token = typeof result === "string" ? result : result.token;
  if (!token) throw new Error("Google did not return an access token.");
  return token;
}

export async function withGoogleSheetsClient<T>(interactive: boolean, operation: (client: GoogleSheetsClient) => Promise<T>): Promise<T> {
  let token = await authToken(interactive);
  try {
    return await operation(new GoogleSheetsClient(token));
  } catch (error) {
    if (!(error instanceof GoogleSheetsApiError) || error.status !== 401) throw error;
    await chrome.identity.removeCachedAuthToken({ token });
    token = await authToken(interactive);
    return operation(new GoogleSheetsClient(token));
  }
}

export async function disconnectGoogle(): Promise<void> {
  await chrome.identity.clearAllCachedAuthTokens();
}
