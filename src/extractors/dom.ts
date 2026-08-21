import type { ExtractedFields, PageContext } from "./types";

export function textAt(document: Document, selectors: string[]): string {
  for (const selector of selectors) {
    const text = document.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim();
    if (text) return text;
  }
  return "";
}

export function metaContent(document: Document, names: string[]): string {
  for (const name of names) {
    const value = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute("content")?.trim();
    if (value) return value;
  }
  return "";
}

type JobPosting = {
  "@type"?: string | string[];
  title?: string;
  hiringOrganization?: { name?: string };
  jobLocation?: { address?: { addressLocality?: string; addressRegion?: string; addressCountry?: string } } | Array<{ address?: { addressLocality?: string; addressRegion?: string; addressCountry?: string } }>;
  datePosted?: string;
  validThrough?: string;
};

function readJsonLd(document: Document): JobPosting[] {
  const values: JobPosting[] = [];
  document.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
    try {
      const parsed: unknown = JSON.parse(script.textContent ?? "");
      const candidates = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && "@graph" in parsed && Array.isArray(parsed["@graph"])
          ? parsed["@graph"]
          : [parsed];
      candidates.forEach((candidate) => {
        if (candidate && typeof candidate === "object") {
          const type = (candidate as JobPosting)["@type"];
          if (type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting"))) values.push(candidate as JobPosting);
        }
      });
    } catch {
      // A malformed unrelated JSON-LD block should not stop page extraction.
    }
  });
  return values;
}

function locationFromPosting(posting: JobPosting): string {
  const location = Array.isArray(posting.jobLocation) ? posting.jobLocation[0] : posting.jobLocation;
  const address = location?.address;
  return [address?.addressLocality, address?.addressRegion, address?.addressCountry].filter(Boolean).join(", ");
}

export function genericFields(context: PageContext): ExtractedFields {
  const posting = readJsonLd(context.document)[0];
  return {
    role: posting?.title ?? textAt(context.document, ["h1", "[data-qa='job-title']", "[data-testid='job-title']"]),
    company:
      posting?.hiringOrganization?.name ??
      metaContent(context.document, ["company", "job:company"]) ??
      textAt(context.document, ["[data-qa='company-name']", "[data-testid='company-name']"]),
    location: locationFromPosting(posting ?? {}) || textAt(context.document, ["[data-qa='job-location']", "[data-testid='job-location']", ".location"]),
    openDate: posting?.datePosted?.slice(0, 10) ?? "",
    deadline: posting?.validThrough?.slice(0, 10) ?? "",
    jobUrl: context.url
  };
}
