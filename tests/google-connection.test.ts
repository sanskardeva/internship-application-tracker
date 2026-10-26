import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GoogleSheetsClient } from "../src/sheets/api";
import { TRACKER_SETTINGS_KEY } from "../src/settings";

const mocks = vi.hoisted(() => ({
  withClient: vi.fn(),
  testConnection: vi.fn()
}));
vi.mock("../src/google/auth", () => ({
  withGoogleSheetsClient: mocks.withClient,
  hasOAuthConfiguration: () => true,
  disconnectGoogle: vi.fn()
}));
vi.mock("../src/sheets/tracker", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/sheets/tracker")>(),
  testTrackerConnection: mocks.testConnection
}));

async function connect(spreadsheetId = "test-sheet") {
  const listener = vi.fn();
  vi.stubGlobal("chrome", {
    storage: { local: { get: vi.fn().mockResolvedValue({ [TRACKER_SETTINGS_KEY]: { spreadsheetId, sheetName: "Internship Tracker" } }) } },
    runtime: { onMessage: { addListener: listener } }
  });
  mocks.withClient.mockImplementation(async (_interactive: boolean, operation: (client: GoogleSheetsClient) => Promise<unknown>) => operation({} as GoogleSheetsClient));
  await import("../src/background/service-worker");
  return new Promise<Record<string, unknown>>((resolve) => {
    listener.mock.calls[0][0]({ type: "CONNECT_GOOGLE" }, {}, resolve);
  });
}

describe("Google connection verification", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("does not claim success when Google rejects spreadsheet access", async () => {
    const { GoogleSheetsApiError } = await import("../src/sheets/api");
    mocks.testConnection.mockRejectedValue(new GoogleSheetsApiError("Forbidden", 403));
    await expect(connect()).resolves.toMatchObject({ ok: false, error: expect.stringContaining("Google denied access") });
  });

  it("reports the verified headers after checking the saved tracker", async () => {
    mocks.testConnection.mockResolvedValue({ headerRow: 15 });
    await expect(connect()).resolves.toEqual({ ok: true, headerRow: 15 });
    expect(mocks.withClient).toHaveBeenCalledWith(true, expect.any(Function), true);
  });

  it("allows authorization before a spreadsheet has been chosen without claiming verification", async () => {
    await expect(connect("")).resolves.toEqual({ ok: true, headerRow: undefined });
    expect(mocks.testConnection).not.toHaveBeenCalled();
  });
});
