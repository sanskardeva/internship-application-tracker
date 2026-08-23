import { findLikelyDuplicates, type DuplicateMatch } from "../core/duplicates";
import type { JobApplication } from "../core/model";
import type { TrackerSettings } from "../settings";
import type { GoogleSheetsClient } from "./api";
import {
  applicationFromSheetRow, columnToA1, discoverHeaderSchema, quoteSheetName, serializeApplicationRow, type HeaderSchema
} from "./schema";

export class TrackerConfigurationError extends Error {}

export interface TrackerConnection {
  schema: HeaderSchema;
  rows: unknown[][];
}

async function connect(client: GoogleSheetsClient, settings: TrackerSettings): Promise<TrackerConnection> {
  if (!settings.spreadsheetId) throw new TrackerConfigurationError("Enter a Spreadsheet ID in Settings first.");
  const metadata = await client.getMetadata(settings.spreadsheetId);
  const titles = metadata.sheets?.map((sheet) => sheet.properties?.title).filter(Boolean) ?? [];
  if (!titles.includes(settings.sheetName)) throw new TrackerConfigurationError(`Could not find the "${settings.sheetName}" tab.`);

  const sheet = quoteSheetName(settings.sheetName);
  const headerResponse = await client.getValues(settings.spreadsheetId, `${sheet}!1:50`);
  const schema = discoverHeaderSchema(headerResponse.values ?? []);
  const first = columnToA1(schema.firstColumn);
  const last = columnToA1(schema.lastColumn);
  const dataResponse = await client.getValues(settings.spreadsheetId, `${sheet}!${first}${schema.headerRow + 1}:${last}`);
  return { schema, rows: dataResponse.values ?? [] };
}

export async function testTrackerConnection(client: GoogleSheetsClient, settings: TrackerSettings): Promise<HeaderSchema> {
  return (await connect(client, settings)).schema;
}

export async function findTrackerDuplicates(
  client: GoogleSheetsClient, settings: TrackerSettings, application: JobApplication
): Promise<{ connection: TrackerConnection; duplicates: DuplicateMatch[] }> {
  const connection = await connect(client, settings);
  const existing = connection.rows.map((row) => applicationFromSheetRow(row, connection.schema));
  return { connection, duplicates: findLikelyDuplicates(application, existing) };
}

export async function appendApplication(
  client: GoogleSheetsClient, settings: TrackerSettings, application: JobApplication, connection: TrackerConnection
): Promise<void> {
  const sheet = quoteSheetName(settings.sheetName);
  const first = columnToA1(connection.schema.firstColumn);
  const last = columnToA1(connection.schema.lastColumn);
  const range = `${sheet}!${first}${connection.schema.headerRow}:${last}`;
  await client.appendValues(settings.spreadsheetId, range, serializeApplicationRow(application, connection.schema));
}
