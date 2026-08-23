import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { extractApplication } from "../src/extractors";

function extract(html: string, url: string) {
  return extractApplication({ document: new JSDOM(html).window.document, url, now: new Date("2026-08-23T12:00:00Z") }).application;
}

describe("existing ATS adapters", () => {
  it("keeps Lever role and location extraction", () => {
    expect(extract("<div class='posting-headline'><h2>Platform Intern</h2></div><div class='posting-categories'><span class='location'>Remote</span></div>", "https://jobs.lever.co/acme/123"))
      .toMatchObject({ source: "lever", role: "Platform Intern", location: "Remote" });
  });

  it("keeps Ashby role and location extraction", () => {
    expect(extract("<h1>Data Intern</h1><span data-testid='job-location'>Austin, TX</span>", "https://jobs.ashbyhq.com/acme/123"))
      .toMatchObject({ source: "ashby", role: "Data Intern", location: "Austin, TX" });
  });

  it("keeps Workday role and location extraction", () => {
    expect(extract("<div data-automation-id='jobPostingHeader'>Research Intern</div><div data-automation-id='locations'>locationsCincinnati, OH</div>", "https://acme.myworkdayjobs.com/en-US/careers/job/123"))
      .toMatchObject({ source: "workday", role: "Research Intern", location: "Cincinnati, OH" });
  });
});
