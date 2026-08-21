import { textAt } from "./dom";
import type { JobExtractor } from "./types";

export const greenhouseExtractor: JobExtractor = {
  source: "greenhouse",
  extract: ({ document }) => ({
    role: textAt(document, ["#header h1", ".app-title", "h1"]),
    company: textAt(document, ["#header .company-name", ".company-name"]),
    location: textAt(document, ["#header .location", ".location"])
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
    location: textAt(document, ["[data-automation-id='locations']", "[data-automation-id='jobPostingLocation']"])
  })
};

export const atsExtractors: JobExtractor[] = [greenhouseExtractor, leverExtractor, ashbyExtractor, workdayExtractor];
