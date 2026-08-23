export const APPLICATION_STATUSES = [
  "Not Started",
  "Applied",
  "OA / Assessment",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn"
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type ApplicationSource = "microsoft" | "greenhouse" | "lever" | "ashby" | "workday" | "generic";

/** The internal representation that will later map to the Sheet's named headers. */
export interface JobApplication {
  role: string;
  company: string;
  industry: string;
  location: string;
  applyDate: string;
  openDate: string;
  deadline: string;
  status: ApplicationStatus;
  jobUrl: string;
  notes: string;
  source: ApplicationSource;
  detectedAt: string;
}

export type ApplicationFields = Omit<JobApplication, "source" | "detectedAt">;

export interface ExtractionResult {
  application: JobApplication;
  confidence: "low" | "medium" | "high";
}
