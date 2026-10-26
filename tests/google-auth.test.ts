import { describe, expect, it, vi } from "vitest";
import { createGoogleAuthenticator, type AuthEnvironment } from "../src/google/auth";

const scope = "https://www.googleapis.com/auth/spreadsheets";

function environment(overrides: Partial<AuthEnvironment> = {}): AuthEnvironment {
  return {
    identity: {}, manifest: () => ({}), edgeClientId: "", createState: () => "expected-state", ...overrides
  };
}

describe("Google OAuth capability paths", () => {
  it("uses Chrome getAuthToken when the supported API and manifest client are present", async () => {
    const getAuthToken = vi.fn().mockResolvedValue({ token: "chrome-token" });
    const auth = createGoogleAuthenticator(environment({
      identity: { getAuthToken },
      manifest: () => ({ oauth2: { client_id: "chrome-client.apps.googleusercontent.com" } })
    }));

    expect(auth.provider()).toBe("chrome");
    await expect(auth.getToken(true)).resolves.toEqual({ token: "chrome-token", provider: "chrome" });
    expect(getAuthToken).toHaveBeenCalledWith({ interactive: true });
  });

  it("uses launchWebAuthFlow with an extension redirect when getAuthToken is unavailable", async () => {
    const redirectUri = "https://edge-extension-id.chromiumapp.org/google-oauth";
    const launchWebAuthFlow = vi.fn(async ({ url }: { url: string }) => {
      const request = new URL(url);
      expect(request.searchParams.get("client_id")).toBe("edge-client.apps.googleusercontent.com");
      expect(request.searchParams.get("redirect_uri")).toBe(redirectUri);
      expect(request.searchParams.get("response_type")).toBe("token");
      expect(request.searchParams.get("scope")).toBe(scope);
      expect(request.searchParams.has("prompt")).toBe(false);
      return `${redirectUri}#access_token=edge-token&token_type=Bearer&scope=${encodeURIComponent(scope)}&state=${request.searchParams.get("state")}`;
    });
    const auth = createGoogleAuthenticator(environment({
      identity: { getRedirectURL: () => redirectUri, launchWebAuthFlow }, edgeClientId: "edge-client.apps.googleusercontent.com"
    }));

    expect(auth.provider()).toBe("web");
    await expect(auth.getToken(true)).resolves.toEqual({ token: "edge-token", provider: "web" });
    expect(launchWebAuthFlow).toHaveBeenCalledWith(expect.objectContaining({ interactive: true }));
  });

  it("falls back to the web flow if a browser exposes but rejects getAuthToken as unsupported", async () => {
    const redirectUri = "https://edge-extension-id.chromiumapp.org/google-oauth";
    const auth = createGoogleAuthenticator(environment({
      identity: {
        getAuthToken: vi.fn().mockRejectedValue(new Error("This API is not supported")),
        getRedirectURL: () => redirectUri,
        launchWebAuthFlow: vi.fn().mockResolvedValue(`${redirectUri}#access_token=edge-token&token_type=Bearer&scope=${encodeURIComponent(scope)}&state=expected-state`)
      },
      manifest: () => ({ oauth2: { client_id: "chrome-client.apps.googleusercontent.com" } }),
      edgeClientId: "edge-client.apps.googleusercontent.com"
    }));

    await expect(auth.getToken(true)).resolves.toEqual({ token: "edge-token", provider: "web" });
  });

  it("asks Google to show the account chooser only for an explicit connection", async () => {
    const redirectUri = "https://edge-extension-id.chromiumapp.org/google-oauth";
    const launchWebAuthFlow = vi.fn(async ({ url }: { url: string }) => {
      expect(new URL(url).searchParams.get("prompt")).toBe("select_account");
      return `${redirectUri}#access_token=edge-token&token_type=Bearer&scope=${encodeURIComponent(scope)}&state=expected-state`;
    });
    const auth = createGoogleAuthenticator(environment({
      identity: { getRedirectURL: () => redirectUri, launchWebAuthFlow }, edgeClientId: "edge-client.apps.googleusercontent.com"
    }));

    await expect(auth.getToken(true, true)).resolves.toEqual({ token: "edge-token", provider: "web" });
  });

  it("rejects a redirect with a mismatched state", async () => {
    const redirectUri = "https://edge-extension-id.chromiumapp.org/google-oauth";
    const auth = createGoogleAuthenticator(environment({
      identity: { getRedirectURL: () => redirectUri, launchWebAuthFlow: vi.fn().mockResolvedValue(`${redirectUri}#access_token=edge-token&token_type=Bearer&scope=${encodeURIComponent(scope)}&state=wrong`) },
      edgeClientId: "edge-client.apps.googleusercontent.com"
    }));

    await expect(auth.getToken(true)).rejects.toThrow("state validation failed");
  });

  it("rejects a redirect that is not the extension callback", async () => {
    const auth = createGoogleAuthenticator(environment({
      identity: {
        getRedirectURL: () => "https://edge-extension-id.chromiumapp.org/google-oauth",
        launchWebAuthFlow: vi.fn().mockResolvedValue(`https://unexpected.example/google-oauth#access_token=edge-token&token_type=Bearer&scope=${encodeURIComponent(scope)}&state=expected-state`)
      },
      edgeClientId: "edge-client.apps.googleusercontent.com"
    }));

    await expect(auth.getToken(true)).rejects.toThrow("unexpected redirect URL");
  });
});
