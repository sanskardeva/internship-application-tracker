import { APPLICATION_STATUSES, type ApplicationStatus, type JobApplication } from "./model";

const trim = (value: string): string => value.replace(/\s+/g, " ").trim();

export function normalizeLocation(value: string): string {
  let normalized = trim(value);
  normalized = normalized.replace(/^locations?\s*:\s*/i, "");
  normalized = normalized.replace(/^locations?\s+/i, "");
  normalized = normalized.replace(/^locations?(?=[A-Z])/, "");
  return trim(normalized).replace(/[;,]\s*$/, "");
}

export function normalizeJobUrl(value: string): string {
  if (!value) return "";

  try {
    const url = new URL(value);
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gh_src"].forEach((key) =>
      url.searchParams.delete(key)
    );
    url.hash = "";
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/$/, "");
    return url.toString();
  } catch {
    return trim(value);
  }
}

export function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function isApplicationStatus(value: string): value is ApplicationStatus {
  return (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export function normalizeApplication(application: JobApplication): JobApplication {
  return {
    ...application,
    role: trim(application.role),
    company: trim(application.company),
    industry: trim(application.industry),
    location: normalizeLocation(application.location),
    applyDate: trim(application.applyDate),
    openDate: trim(application.openDate),
    deadline: trim(application.deadline),
    status: isApplicationStatus(application.status) ? application.status : "Applied",
    jobUrl: normalizeJobUrl(application.jobUrl),
    notes: application.notes.trim(),
    detectedAt: application.detectedAt
  };
}

export function validateApplication(application: JobApplication): string[] {
  const errors: string[] = [];
  if (!application.role) errors.push("Role is required.");
  if (!application.company) errors.push("Company is required.");
  if (!application.applyDate) errors.push("Apply date is required.");
  if (!application.jobUrl) errors.push("Job URL is required.");
  return errors;
}
