import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { extractApplication } from "../src/extractors";

describe("generic extractor", () => {
  it("uses JobPosting JSON-LD without inventing missing fields", () => {
    const dom = new JSDOM(`<!doctype html><script type="application/ld+json">{
      "@context":"https://schema.org", "@type":"JobPosting", "title":"Research Intern",
      "hiringOrganization":{"name":"Example Labs"}, "jobLocation":{"address":{"addressLocality":"Boston","addressRegion":"MA"}},
      "datePosted":"2026-08-01", "validThrough":"2026-09-01"
    }</script>`);
    const result = extractApplication({ document: dom.window.document, url: "https://jobs.example.com/research", now: new Date("2026-08-21T10:00:00Z") });
    expect(result.application).toMatchObject({
      role: "Research Intern", company: "Example Labs", location: "Boston, MA", applyDate: "2026-08-21", openDate: "2026-08-01", deadline: "2026-09-01", industry: ""
    });
  });

  it("uses a page heading when no structured job data is available", () => {
    const dom = new JSDOM("<h1>Design Intern</h1><p class='location'>New York, NY</p>");
    const result = extractApplication({ document: dom.window.document, url: "https://careers.example.com/design", now: new Date("2026-08-21T10:00:00Z") });
    expect(result.application).toMatchObject({ role: "Design Intern", location: "New York, NY", company: "", deadline: "" });
  });
});
