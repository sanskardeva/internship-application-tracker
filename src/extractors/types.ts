import type { ApplicationSource, JobApplication } from "../core/model";

export interface PageContext {
  document: Document;
  url: string;
  now: Date;
}

export type ExtractedFields = Partial<Omit<JobApplication, "source" | "detectedAt" | "status">>;

export interface JobExtractor {
  source: ApplicationSource;
  extract(context: PageContext): ExtractedFields;
}
