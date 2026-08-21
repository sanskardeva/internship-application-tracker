import { describe, expect, it } from "vitest";
import { findLikelyDuplicates } from "../src/core/duplicates";
import { normalizeApplication, normalizeJobUrl } from "../src/core/normalization";
import type { JobApplication } from "../src/core/model";

const application: JobApplication = {
  role: "  Software   Engineering Intern ", company: " Acme ", industry: "", location: "Remote", applyDate: "2026-08-21",
  openDate: "", deadline: "", status: "Applied", jobUrl: "https://jobs.example.com/role/?utm_source=foo#section", notes: " note ", source: "generic", detectedAt: "2026-08-21T12:00:00.000Z"
};

describe("normalization", () => {
  it("removes tracking URL data and normalizes text", () => {
    expect(normalizeJobUrl(application.jobUrl)).toBe("https://jobs.example.com/role");
    expect(normalizeApplication(application)).toMatchObject({ role: "Software Engineering Intern", company: "Acme", notes: "note" });
  });

  it("finds a URL duplicate", () => {
    expect(findLikelyDuplicates(normalizeApplication(application), [normalizeApplication(application)])).toHaveLength(1);
  });
});
