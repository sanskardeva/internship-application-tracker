import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { extractApplication } from "../src/extractors";

function fixture(name: string): Document {
  return new JSDOM(readFileSync(resolve("tests", "fixtures", name), "utf8")).window.document;
}

describe("Microsoft Careers selected-job extraction", () => {
  it("prefers the actual job heading over generic position labels and extracts detail metadata", () => {
    const result = extractApplication({
      document: fixture("microsoft-selected-job.html"),
      url: "https://apply.careers.microsoft.com/careers?query=software",
      now: new Date("2026-08-23T12:00:00Z")
    });

    expect(result.application).toMatchObject({
      source: "microsoft",
      role: "Technical Program Manager: Internship Opportunities",
      company: "Microsoft",
      location: "United States, Washington, Redmond",
      openDate: "2026-08-03",
      jobUrl: "https://apply.careers.microsoft.com/careers/job/200046366",
      industry: ""
    });
    expect(result.application.role).not.toBe("Single Position");
  });

  it("leaves a role blank when only generic position labels are present", () => {
    const result = extractApplication({
      document: fixture("microsoft-generic-title.html"),
      url: "https://apply.careers.microsoft.com/careers/job/1970393556953114",
      now: new Date("2026-08-23T12:00:00Z")
    });

    expect(result.application.role).toBe("");
  });
});

describe("Greenhouse posting extraction", () => {
  it("returns the complete PDT-style title, human-readable company, and location", () => {
    const result = extractApplication({
      document: fixture("greenhouse-pdt-posting.html"),
      url: "https://job-boards.greenhouse.io/pdtpartners/jobs/8077685",
      now: new Date("2026-08-23T12:00:00Z")
    });

    expect(result.application).toMatchObject({
      source: "greenhouse",
      role: "Summer 2027 Software Engineering Intern",
      company: "PDT Partners",
      location: "New York, NY",
      openDate: "",
      jobUrl: "https://job-boards.greenhouse.io/pdtpartners/jobs/8077685",
      industry: ""
    });
  });
});
