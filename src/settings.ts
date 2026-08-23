export const DEFAULT_SHEET_NAME = "Internship Tracker";
export const TRACKER_SETTINGS_KEY = "trackerSettings";

export interface TrackerSettings {
  spreadsheetId: string;
  sheetName: string;
}

export const DEFAULT_SETTINGS: TrackerSettings = { spreadsheetId: "", sheetName: DEFAULT_SHEET_NAME };

export function normalizeSpreadsheetId(value: string): string {
  const cleaned = value.trim();
  const fromUrl = cleaned.match(/\/spreadsheets\/d\/([^/?#]+)/)?.[1];
  return fromUrl ?? cleaned;
}

export function normalizeSettings(value: Partial<TrackerSettings>): TrackerSettings {
  return {
    spreadsheetId: normalizeSpreadsheetId(value.spreadsheetId ?? ""),
    sheetName: value.sheetName?.trim() || DEFAULT_SHEET_NAME
  };
}
