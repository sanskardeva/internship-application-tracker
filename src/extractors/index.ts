import { toIsoDate } from "../core/normalization";
import type { ExtractionResult, JobApplication } from "../core/model";
import { detectAts } from "./ats-detector";
import { atsExtractors } from "./adapters";
import { genericFields } from "./dom";
import type { ExtractedFields, PageContext } from "./types";

function mergeFields(base: ExtractedFields, specific: ExtractedFields): ExtractedFields {
  return Object.fromEntries(
    Object.keys({ ...base, ...specific }).map((key) => {
      const typedKey = key as keyof ExtractedFields;
      return [typedKey, specific[typedKey] || base[typedKey] || ""];
    })
  ) as ExtractedFields;
}

export function extractApplication(context: PageContext): ExtractionResult {
  const source = detectAts(context.url);
  const generic = genericFields(context);
  const adapter = atsExtractors.find((extractor) => extractor.source === source);
  // Site adapters run last: their selected-detail information is more specific than page-wide markup.
  const fields = adapter ? mergeFields(generic, adapter.extract(context)) : generic;
  const populatedCount = [fields.role, fields.company, fields.location].filter(Boolean).length;

  const application: JobApplication = {
    role: fields.role ?? "",
    company: fields.company ?? "",
    industry: "",
    location: fields.location ?? "",
    applyDate: toIsoDate(context.now),
    openDate: fields.openDate ?? "",
    deadline: fields.deadline ?? "",
    status: "Applied",
    jobUrl: fields.jobUrl ?? context.url,
    notes: "",
    source,
    detectedAt: context.now.toISOString()
  };

  return { application, confidence: populatedCount >= 3 ? "high" : populatedCount >= 2 ? "medium" : "low" };
}
