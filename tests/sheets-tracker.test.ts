import { describe, expect, it, vi } from "vitest";
import type { JobApplication } from "../src/core/model";
import { GoogleSheetsClient } from "../src/sheets/api";
import { appendApplication, findTrackerDuplicates } from "../src/sheets/tracker";

const headers = ["Role", "Company", "Industry", "Location", "Apply Date", "Open Date", "Deadline", "Status", "Job URL", "Notes"];
const candidate: JobApplication = {
  role: "Software Intern", company: "Acme", industry: "", location: "Remote", applyDate: "2026-08-23", openDate: "",
  deadline: "", status: "Applied", jobUrl: "https://jobs.example.com/123?utm_source=test", notes: "", source: "generic",
  detectedAt: "2026-08-23T12:00:00.000Z"
};

function response(value: unknown): Response {
  return new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("tracker Sheets workflow", () => {
  it("detects a URL duplicate and writes to the first empty row despite later data", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ sheets: [{ properties: { title: "Internship Tracker" } }] }))
      .mockResolvedValueOnce(response({ values: [headers] }))
      .mockResolvedValueOnce(response({ values: [["Software Intern", "Acme", "", "Remote", "2026-08-22", "", "", "Applied", "https://jobs.example.com/123", ""]] }))
      .mockResolvedValueOnce(response({ values: [["Software Intern", "Acme"], [], ["existing entry"]] }))
      .mockResolvedValueOnce(response({ updatedRows: 1 }));
    const client = new GoogleSheetsClient("token", fetcher);
    const settings = { spreadsheetId: "sheet-id", sheetName: "Internship Tracker" };

    const result = await findTrackerDuplicates(client, settings, candidate);
    expect(result.duplicates[0].reasons).toContain("same job URL");
    expect(fetcher).toHaveBeenCalledTimes(3);

    await appendApplication(client, settings, candidate, result.connection);
    expect(fetcher).toHaveBeenCalledTimes(5);
    expect(String(fetcher.mock.calls[3][0])).toContain("valueRenderOption=FORMULA");
    expect(decodeURIComponent(String(fetcher.mock.calls[4][0]))).toContain("'Internship Tracker'!A3:J3");
    const appendBody = JSON.parse(String(fetcher.mock.calls[4][1]?.body));
    expect(appendBody.values[0]).toContain("2026-08-23");
  });

  it("treats formulas and zero values as occupied and respects the discovered header row", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ sheets: [{ properties: { title: "Internship Tracker" } }] }))
      .mockResolvedValueOnce(response({ values: [...Array.from({ length: 14 }, () => []), headers] }))
      .mockResolvedValueOnce(response({ values: [["Existing"]] }))
      .mockResolvedValueOnce(response({ values: [["Existing"], ["=\"\""], [0]] }))
      .mockResolvedValueOnce(response({ updatedRows: 1 }));
    const client = new GoogleSheetsClient("token", fetcher);
    const settings = { spreadsheetId: "sheet-id", sheetName: "Internship Tracker" };
    const { connection } = await findTrackerDuplicates(client, settings, candidate);
    await appendApplication(client, settings, candidate, connection);
    expect(decodeURIComponent(String(fetcher.mock.calls[4][0]))).toContain("'Internship Tracker'!A19:J19");
  });

  it("does not report success when the API does not confirm a row update", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ sheets: [{ properties: { title: "Internship Tracker" } }] }))
      .mockResolvedValueOnce(response({ values: [headers] }))
      .mockResolvedValueOnce(response({ values: [] }))
      .mockResolvedValueOnce(response({ values: [] }))
      .mockResolvedValueOnce(response({ updatedRows: 0 }));
    const client = new GoogleSheetsClient("token", fetcher);
    const settings = { spreadsheetId: "sheet-id", sheetName: "Internship Tracker" };
    const { connection } = await findTrackerDuplicates(client, settings, candidate);
    await expect(appendApplication(client, settings, candidate, connection)).rejects.toThrow("did not confirm");
  });
});
