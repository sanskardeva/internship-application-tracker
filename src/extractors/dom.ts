import type { ExtractedFields, PageContext } from "./types";

const GENERIC_JOB_TITLES = new Set([
  "jobs", "careers", "job search", "search results", "search jobs", "job openings", "single position", "multiple positions"
]);

export function cleanText(value: string | null | undefined): string {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

export function isMeaningfulJobTitle(value: string): boolean {
  const normalized = cleanText(value).toLocaleLowerCase();
  return Boolean(normalized) && !GENERIC_JOB_TITLES.has(normalized) && normalized !== "apply for this job";
}

export function textAt(root: ParentNode, selectors: string[], accept: (value: string) => boolean = Boolean): string {
  for (const selector of selectors) {
    const text = cleanText(root.querySelector(selector)?.textContent);
    if (accept(text)) return text;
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

export function firstElement(document: Document, selectors: string[]): Element | null {
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) return element;
  }
  return null;
}

/** Finds the value visually paired with a short field label in a site-specific detail pane. */
export function textByLabel(root: ParentNode, labels: string[]): string {
  const wanted = labels.map((label) => label.toLocaleLowerCase().replace(/:$/, ""));
  const elements = root.querySelectorAll("dt, label, span, p, div");
  for (const element of elements) {
    const label = cleanText(element.textContent).toLocaleLowerCase().replace(/:$/, "");
    if (!wanted.includes(label)) continue;

    const sibling = element.nextElementSibling;
    const siblingText = cleanText(sibling?.textContent);
    if (siblingText && siblingText.toLocaleLowerCase() !== label) return siblingText;

    const parent = element.parentElement;
    if (parent) {
      const children = Array.from(parent.children);
      const position = children.indexOf(element);
      const value = cleanText(children[position + 1]?.textContent);
      if (value && value.toLocaleLowerCase() !== label) return value;
    }
  }
  return "";
}

export function visibleDateToIso(value: string): string {
  const cleaned = cleanText(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  const match = cleaned.match(/^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2}),?\s+(\d{4})$/i);
  if (!match) return "";
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const month = months.indexOf(match[1].slice(0, 3).toLocaleLowerCase());
  if (month < 0) return "";
  return `${match[3]}-${String(month + 1).padStart(2, "0")}-${match[2].padStart(2, "0")}`;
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

export function jobPostingFields(document: Document): ExtractedFields {
  const posting = readJsonLd(document)[0];
  return {
    role: posting?.title ?? "",
    company: posting?.hiringOrganization?.name ?? "",
    location: locationFromPosting(posting ?? {}),
    openDate: visibleDateToIso(posting?.datePosted ?? ""),
    deadline: visibleDateToIso(posting?.validThrough ?? "")
  };
}

export function metaFields(document: Document): ExtractedFields {
  return {
    role: metaContent(document, ["job:title", "og:title"]),
    company: metaContent(document, ["company", "job:company"]),
    location: metaContent(document, ["job:location"])
  };
}

export function genericDomFields(document: Document): ExtractedFields {
  return {
    role: textAt(document, ["[data-qa='job-title']", "[data-testid='job-title']", "h1"], isMeaningfulJobTitle),
    company: textAt(document, ["[data-qa='company-name']", "[data-testid='company-name']"]),
    location: textAt(document, ["[data-qa='job-location']", "[data-testid='job-location']", ".job-location", ".location"])
  };
}

export function documentTitleFields(document: Document): ExtractedFields {
  const title = cleanText(document.title).split(/\s+[|–—-]\s+/)[0] ?? "";
  return { role: isMeaningfulJobTitle(title) ? title : "" };
}

export function genericFields(context: PageContext): ExtractedFields {
  const structured = jobPostingFields(context.document);
  const meta = metaFields(context.document);
  const dom = genericDomFields(context.document);
  const title = documentTitleFields(context.document);
  return {
    // The merge order is intentionally low-confidence title → generic DOM → metadata → JobPosting.
    role: structured.role || meta.role || dom.role || title.role,
    company: structured.company || meta.company || dom.company,
    location: structured.location || meta.location || dom.location,
    openDate: structured.openDate,
    deadline: structured.deadline,
    jobUrl: context.url
  };
}
