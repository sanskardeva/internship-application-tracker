import { normalizeJobUrl } from "./normalization";
import type { JobApplication } from "./model";

export interface DuplicateMatch {
  application: JobApplication;
  reasons: string[];
}

/** Conservative duplicate heuristic for local pending records and future Sheet rows. */
export function findLikelyDuplicates(candidate: JobApplication, existing: JobApplication[]): DuplicateMatch[] {
  const candidateUrl = normalizeJobUrl(candidate.jobUrl);
  const candidateCompany = candidate.company.toLocaleLowerCase();
  const candidateRole = candidate.role.toLocaleLowerCase();

  return existing.flatMap((application) => {
    const reasons: string[] = [];
    if (candidateUrl && candidateUrl === normalizeJobUrl(application.jobUrl)) reasons.push("same job URL");
    if (
      candidateCompany &&
      candidateRole &&
      candidateCompany === application.company.toLocaleLowerCase() &&
      candidateRole === application.role.toLocaleLowerCase() &&
      candidate.applyDate === application.applyDate
    ) {
      reasons.push("same company, role, and apply date");
    }
    return reasons.length ? [{ application, reasons }] : [];
  });
}
