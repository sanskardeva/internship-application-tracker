import { normalizeJobUrl } from "./normalization";
import type { JobApplication } from "./model";

export interface DuplicateMatch {
  application: JobApplication;
  reasons: string[];
}

function normalizedIdentity(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

function datesAreRecent(left: string, right: string): boolean {
  const leftTime = Date.parse(left);
  const rightTime = Date.parse(right);
  if (!Number.isFinite(leftTime) || !Number.isFinite(rightTime)) return false;
  return Math.abs(leftTime - rightTime) <= 30 * 24 * 60 * 60 * 1000;
}

/** Conservative duplicate heuristic for local pending records and future Sheet rows. */
export function findLikelyDuplicates(candidate: JobApplication, existing: JobApplication[]): DuplicateMatch[] {
  const candidateUrl = normalizeJobUrl(candidate.jobUrl);
  const candidateCompany = normalizedIdentity(candidate.company);
  const candidateRole = normalizedIdentity(candidate.role);

  return existing.flatMap((application) => {
    const reasons: string[] = [];
    if (candidateUrl && candidateUrl === normalizeJobUrl(application.jobUrl)) reasons.push("same job URL");
    if (
      candidateCompany &&
      candidateRole &&
      candidateCompany === normalizedIdentity(application.company) &&
      candidateRole === normalizedIdentity(application.role) &&
      datesAreRecent(candidate.applyDate, application.applyDate)
    ) {
      reasons.push("same company and role within 30 days");
    }
    return reasons.length ? [{ application, reasons }] : [];
  });
}
