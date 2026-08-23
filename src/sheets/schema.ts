import { isApplicationStatus, normalizeApplication } from "../core/normalization";
import type { ApplicationStatus, JobApplication } from "../core/model";

export const TRACKER_HEADERS = [
  "Role", "Company", "Industry", "Location", "Apply Date", "Open Date", "Deadline", "Status", "Job URL", "Notes"
] as const;

export type TrackerHeader = (typeof TRACKER_HEADERS)[number];

export interface HeaderSchema {
  headerRow: number;
  firstColumn: number;
  lastColumn: number;
  columns: Record<TrackerHeader, number>;
}

export class TrackerSchemaError extends Error {}

export function normalizeHeader(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

export function discoverHeaderSchema(rows: unknown[][]): HeaderSchema {
  const required = new Map(TRACKER_HEADERS.map((header) => [normalizeHeader(header), header]));
  let bestMissing = [...TRACKER_HEADERS];

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const found = new Map<TrackerHeader, number>();
    rows[rowIndex].forEach((value, columnIndex) => {
      const header = required.get(normalizeHeader(value));
      if (header && !found.has(header)) found.set(header, columnIndex);
    });
    const missing = TRACKER_HEADERS.filter((header) => !found.has(header));
    if (missing.length < bestMissing.length) bestMissing = missing;
    if (missing.length === 0) {
      const columns = Object.fromEntries(TRACKER_HEADERS.map((header) => [header, found.get(header)!])) as Record<TrackerHeader, number>;
      const indices = Object.values(columns);
      return { headerRow: rowIndex + 1, firstColumn: Math.min(...indices), lastColumn: Math.max(...indices), columns };
    }
  }

  if (bestMissing.length === 1) throw new TrackerSchemaError(`Missing required column: ${bestMissing[0]}`);
  throw new TrackerSchemaError(`Missing required columns: ${bestMissing.join(", ")}`);
}

const fieldByHeader: Record<TrackerHeader, keyof JobApplication> = {
  Role: "role", Company: "company", Industry: "industry", Location: "location", "Apply Date": "applyDate",
  "Open Date": "openDate", Deadline: "deadline", Status: "status", "Job URL": "jobUrl", Notes: "notes"
};

export function serializeApplicationRow(application: JobApplication, schema: HeaderSchema): string[] {
  const normalized = normalizeApplication(application);
  const row = Array<string>(schema.lastColumn - schema.firstColumn + 1).fill("");
  TRACKER_HEADERS.forEach((header) => {
    row[schema.columns[header] - schema.firstColumn] = String(normalized[fieldByHeader[header]]);
  });
  return row;
}

export function applicationFromSheetRow(row: unknown[], schema: HeaderSchema): JobApplication {
  const get = (header: TrackerHeader): string => String(row[schema.columns[header] - schema.firstColumn] ?? "").trim();
  const status = get("Status");
  return {
    role: get("Role"), company: get("Company"), industry: get("Industry"), location: get("Location"), applyDate: get("Apply Date"),
    openDate: get("Open Date"), deadline: get("Deadline"), status: (isApplicationStatus(status) ? status : "Applied") as ApplicationStatus,
    jobUrl: get("Job URL"), notes: get("Notes"), source: "generic", detectedAt: ""
  };
}

export function columnToA1(index: number): string {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

export function quoteSheetName(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}
