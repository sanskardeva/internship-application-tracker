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
  it("reads headers/data, detects a URL duplicate, and appends only when requested", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(response({ sheets: [{ properties: { title: "Internship Tracker" } }] }))
      .mockResolvedValueOnce(response({ values: [headers] }))
      .mockResolvedValueOnce(response({ values: [["Software Intern", "Acme", "", "Remote", "2026-08-22", "", "", "Applied", "https://jobs.example.com/123", ""]] }))
      .mockResolvedValueOnce(response({ updates: { updatedRows: 1 } }));
    const client = new GoogleSheetsClient("token", fetcher);
    const settings = { spreadsheetId: "sheet-id", sheetName: "Internship Tracker" };

    const result = await findTrackerDuplicates(client, settings, candidate);
    expect(result.duplicates[0].reasons).toContain("same job URL");
    expect(fetcher).toHaveBeenCalledTimes(3);

    await appendApplication(client, settings, candidate, result.connection);
    expect(fetcher).toHaveBeenCalledTimes(4);
    const appendBody = JSON.parse(String(fetcher.mock.calls[3][1]?.body));
    expect(appendBody.values[0]).toContain("2026-08-23");
  });
});
