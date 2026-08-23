import { cleanText, firstElement, isMeaningfulJobTitle, metaContent, textAt, textByLabel, visibleDateToIso } from "./dom";
import { normalizeLocation } from "../core/normalization";
import type { JobExtractor } from "./types";

function humanReadableCompanyFromTitle(document: Document): string {
  const pageTitle = cleanText(document.title);
  const match = pageTitle.match(/\bat\s+(.+?)(?:\s+[|–—-]\s+.*)?$/i);
  return cleanText(match?.[1]);
}

function microsoftJobNumber(root: ParentNode, url: string): string {
  const fromLabel = textByLabel(root, ["Job number", "Job ID", "Requisition ID"]);
  const fromAttribute = root.querySelector("[data-job-number], [data-job-id], [data-requisition-id]")?.getAttribute("data-job-number") ??
    root.querySelector("[data-job-number], [data-job-id], [data-requisition-id]")?.getAttribute("data-job-id") ??
    root.querySelector("[data-job-number], [data-job-id], [data-requisition-id]")?.getAttribute("data-requisition-id");
  const fromUrl = new URL(url).searchParams.get("jobId") ?? new URL(url).searchParams.get("jobNumber");
  const candidate = cleanText(fromLabel || fromAttribute || fromUrl);
  return /^[\w-]+$/.test(candidate) ? candidate : "";
}

function microsoftJobUrl(root: ParentNode, contextUrl: string, jobNumber: string): string {
  if (!jobNumber) return contextUrl;
  const linkedJob = Array.from(root.querySelectorAll<HTMLAnchorElement>("a[href]")).find((anchor) => anchor.href.includes(jobNumber));
  if (linkedJob) return linkedJob.href;

  const current = new URL(contextUrl);
  if (current.pathname.includes(jobNumber)) return `${current.origin}${current.pathname}`;
  return new URL(`/careers/job/${encodeURIComponent(jobNumber)}`, current.origin).toString();
}

function isMicrosoftLocation(value: string): boolean {
  const normalized = cleanText(value).toLocaleLowerCase().replace(/:$/, "");
  return Boolean(normalized) && !["location", "locations", "primary location", "work location"].includes(normalized);
}

export const microsoftExtractor: JobExtractor = {
  source: "microsoft",
  extract: (context) => {
    const detail = firstElement(context.document, [
      "[data-testid*='job-detail']", "[data-automation-id*='job-detail']", "[data-job-detail]", "[data-selected-job]",
      "#job-details", ".job-details", ".job-detail"
    ]) ?? context.document;
    const jobNumber = microsoftJobNumber(detail, context.url);
    return {
      role: textAt(detail, [
        "[data-testid*='job-heading']", "[data-automation-id*='job-heading']", "[data-testid*='job-title']",
        "[data-automation-id*='job-title']", "[data-job-title]", "h1", "h2"
      ], isMeaningfulJobTitle),
      company: "Microsoft",
      location:
        textByLabel(detail, ["Location", "Locations", "Primary location", "Work location"]) ||
        textAt(detail, [
          "[data-testid*='job-location']", "[data-automation-id*='job-location']", "[data-testid*='location']",
          "[data-automation-id*='location']", "[data-job-location]", ".job-location"
        ], isMicrosoftLocation),
      openDate: visibleDateToIso(textByLabel(detail, ["Date posted", "Posted date"])),
      jobUrl: microsoftJobUrl(detail, context.url, jobNumber)
    };
  }
};

export const greenhouseExtractor: JobExtractor = {
  source: "greenhouse",
  extract: ({ document }) => ({
    role: textAt(document, [".job__title", "[data-testid='job-title']", "#header h1", "h1"], isMeaningfulJobTitle),
    company:
      textAt(document, [".job__company", "[data-testid='company-name']", "#header .company-name", ".company-name"]) ||
      metaContent(document, ["greenhouse:company", "og:site_name"]) ||
      humanReadableCompanyFromTitle(document),
    location: textAt(document, [".job__location", "[data-testid='job-location']", "#header .location", ".location"])
  })
};

export const leverExtractor: JobExtractor = {
  source: "lever",
  extract: ({ document }) => ({
    role: textAt(document, [".posting-headline h2", ".posting-headline h1", "h1"]),
    location: textAt(document, [".posting-categories .location", ".location"])
  })
};

export const ashbyExtractor: JobExtractor = {
  source: "ashby",
  extract: ({ document }) => ({
    role: textAt(document, ["h1", "[data-testid='job-title']"]),
    location: textAt(document, ["[data-testid='job-location']", "[data-ashby-job-location]"])
  })
};

export const workdayExtractor: JobExtractor = {
  source: "workday",
  extract: ({ document }) => ({
    role: textAt(document, ["[data-automation-id='jobPostingHeader']", "[data-automation-id='jobPostingHeader'] h1", "h1"]),
    location: normalizeLocation(textAt(document, ["[data-automation-id='locations']", "[data-automation-id='jobPostingLocation']"]))
  })
};

export const atsExtractors: JobExtractor[] = [microsoftExtractor, greenhouseExtractor, leverExtractor, ashbyExtractor, workdayExtractor];
