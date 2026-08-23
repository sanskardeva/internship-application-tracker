import { describe, expect, it } from "vitest";
import type { JobApplication } from "../src/core/model";
import { discoverHeaderSchema, serializeApplicationRow, TrackerSchemaError } from "../src/sheets/schema";

const application: JobApplication = {
  role: "Software Intern", company: "Acme", industry: "", location: "Remote", applyDate: "2026-08-23", openDate: "",
  deadline: "2026-09-01", status: "Applied", jobUrl: "https://jobs.example.com/123", notes: "Referral", source: "generic",
  detectedAt: "2026-08-23T12:00:00.000Z"
};

describe("Google Sheets schema", () => {
  it("discovers trimmed headers on a non-first row and supports reordered columns", () => {
    const schema = discoverHeaderSchema([
      ["Internship applications"],
      [" Company ", "Role", "Location", "Industry", "Status", "Apply   Date", "Deadline", "Open Date", "Notes", "Job URL"]
    ]);
    expect(schema).toMatchObject({ headerRow: 2, firstColumn: 0, lastColumn: 9 });
    expect(serializeApplicationRow(application, schema)).toEqual([
      "Acme", "Software Intern", "Remote", "", "Applied", "2026-08-23", "2026-09-01", "", "Referral", "https://jobs.example.com/123"
    ]);
  });

  it("reports an actionable missing-column error", () => {
    expect(() => discoverHeaderSchema([["Role", "Company", "Industry", "Location", "Apply Date", "Open Date", "Deadline", "Status", "Notes"]]))
      .toThrow(new TrackerSchemaError("Missing required column: Job URL"));
  });
});
