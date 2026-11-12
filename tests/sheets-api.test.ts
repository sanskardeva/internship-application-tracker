import { afterEach, describe, expect, it, vi } from "vitest";
import { GoogleSheetsClient, GoogleSheetsApiError } from "../src/sheets/api";

describe("GoogleSheetsClient", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("binds browser fetch to its global receiver", async () => {
    vi.stubGlobal("fetch", function (this: unknown) {
      if (this !== globalThis) throw new TypeError("Illegal invocation");
      return Promise.resolve(new Response(JSON.stringify({ sheets: [] }), { status: 200 }));
    });

    await expect(new GoogleSheetsClient("test-token").getMetadata("sheet-id"))
      .resolves.toEqual({ sheets: [] });
  });

  it("authorizes and writes a row as raw values through the Sheets API", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ updatedRows: 1 }), {
      status: 200, headers: { "Content-Type": "application/json" }
    }));
    const client = new GoogleSheetsClient("test-token", fetcher);
    await client.updateValues("sheet-id", "'Internship Tracker'!A16:J16", ["Role", "Company"]);

    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toContain("sheets.googleapis.com/v4/spreadsheets/sheet-id/values/");
    expect(String(url)).toContain("?valueInputOption=RAW");
    expect(init?.method).toBe("PUT");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-token");
    expect(JSON.parse(String(init?.body))).toEqual({ majorDimension: "ROWS", values: [["Role", "Company"]] });
  });

  it("surfaces Google API errors without exposing tokens", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ error: { message: "Forbidden" } }), {
      status: 403, headers: { "Content-Type": "application/json" }
    }));
    await expect(new GoogleSheetsClient("secret-token", fetcher).getMetadata("sheet-id"))
      .rejects.toEqual(new GoogleSheetsApiError("Forbidden", 403));
  });
});
