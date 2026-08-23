import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { extractApplication } from "../src/extractors";

function fixture(name: string): Document {
  return new JSDOM(readFileSync(resolve("tests", "fixtures", name), "utf8")).window.document;
}

describe("Microsoft Careers selected-job extraction", () => {
  it("uses the selected detail pane instead of the generic Jobs heading", () => {
    const result = extractApplication({
      document: fixture("microsoft-selected-job.html"),
      url: "https://apply.careers.microsoft.com/careers?query=software",
      now: new Date("2026-08-23T12:00:00Z")
    });

    expect(result.application).toMatchObject({
      source: "microsoft",
      role: "Software Engineering INTERN",
      company: "Microsoft",
      location: "Israel, Multiple Locations",
      openDate: "2026-08-07",
      jobUrl: "https://apply.careers.microsoft.com/careers/job/200047371",
      industry: ""
    });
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
