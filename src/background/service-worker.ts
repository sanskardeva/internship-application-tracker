import { normalizeApplication, validateApplication } from "../core/normalization";
import type { JobApplication } from "../core/model";
import { disconnectGoogle, hasOAuthConfiguration, withGoogleSheetsClient } from "../google/auth";
import { GoogleSheetsApiError } from "../sheets/api";
import { TrackerSchemaError } from "../sheets/schema";
import { appendApplication, findTrackerDuplicates, testTrackerConnection, TrackerConfigurationError } from "../sheets/tracker";
import { DEFAULT_SETTINGS, normalizeSettings, TRACKER_SETTINGS_KEY, type TrackerSettings } from "../settings";
import { createSyncRecord, getSyncRecord, getSyncRecords, updateSyncRecord } from "../storage/sync-records";

interface ExtensionMessage {
  type?: string;
  application?: JobApplication;
  confirmDuplicate?: boolean;
  syncRecordId?: string;
  settings?: Partial<TrackerSettings>;
}

async function getSettings(): Promise<TrackerSettings> {
  const stored = await chrome.storage.local.get(TRACKER_SETTINGS_KEY);
  return normalizeSettings((stored[TRACKER_SETTINGS_KEY] as Partial<TrackerSettings> | undefined) ?? DEFAULT_SETTINGS);
}

function usefulError(error: unknown): string {
  if (error instanceof TrackerSchemaError || error instanceof TrackerConfigurationError) return error.message;
  if (error instanceof GoogleSheetsApiError) {
    if (error.status === 403) return "Google denied access. Confirm the Sheets API is enabled and this account can edit the spreadsheet.";
    if (error.status === 404) return "Spreadsheet not found. Check the Spreadsheet ID and account access.";
    if (error.status === 429) return "Google Sheets is temporarily rate-limiting requests. Try again shortly.";
    return error.message;
  }
  return error instanceof Error ? error.message : "Google Sheets synchronization failed.";
}

async function syncApplication(message: ExtensionMessage) {
  let record = message.syncRecordId ? await getSyncRecord(message.syncRecordId) : undefined;
  if (!record && !message.application) return { ok: false, error: "The local application record could not be found." };

  const application = normalizeApplication(message.application ?? record!.application);
  const errors = validateApplication(application);
  if (errors.length) return { ok: false, errors };

  if (!record) record = await createSyncRecord(application);
  else await updateSyncRecord(record.id, { application, state: "pending", lastError: undefined });

  try {
    const settings = await getSettings();
    const result = await withGoogleSheetsClient(true, async (client) => {
      const duplicateResult = await findTrackerDuplicates(client, settings, application);
      if (duplicateResult.duplicates.length && !message.confirmDuplicate) return { duplicates: duplicateResult.duplicates };
      await appendApplication(client, settings, application, duplicateResult.connection);
      return { duplicates: [] };
    });

    if (result.duplicates.length) {
      await updateSyncRecord(record.id, { state: "pending", lastError: "Possible duplicate requires confirmation." });
      return { ok: false, syncRecordId: record.id, duplicates: result.duplicates.map((duplicate) => ({ reasons: duplicate.reasons })) };
    }

    await updateSyncRecord(record.id, { state: "synced", syncedAt: new Date().toISOString(), lastError: undefined });
    return { ok: true, syncRecordId: record.id };
  } catch (error) {
    const errorMessage = usefulError(error);
    await updateSyncRecord(record.id, { state: "failed", lastError: errorMessage });
    return { ok: false, syncRecordId: record.id, savedLocally: true, error: errorMessage };
  }
}

async function handleMessage(message: ExtensionMessage): Promise<unknown> {
  switch (message.type) {
    case "GET_SETTINGS":
      return { ok: true, settings: await getSettings(), oauthConfigured: hasOAuthConfiguration() };
    case "SAVE_SETTINGS": {
      const settings = normalizeSettings(message.settings ?? {});
      await chrome.storage.local.set({ [TRACKER_SETTINGS_KEY]: settings });
      return { ok: true, settings };
    }
    case "TEST_CONNECTION": {
      try {
        const settings = await getSettings();
        const schema = await withGoogleSheetsClient(true, (client) => testTrackerConnection(client, settings));
        return { ok: true, headerRow: schema.headerRow };
      } catch (error) {
        return { ok: false, error: usefulError(error) };
      }
    }
    case "CONNECT_GOOGLE":
      try {
        const settings = await getSettings();
        const schema = await withGoogleSheetsClient(true, async (client) => {
          if (settings.spreadsheetId) return testTrackerConnection(client, settings);
          return undefined;
        }, true);
        return { ok: true, headerRow: schema?.headerRow };
      } catch (error) {
        return { ok: false, error: usefulError(error) };
      }
    case "DISCONNECT_GOOGLE":
      await disconnectGoogle();
      return { ok: true };
    case "GET_SYNC_RECORDS":
      return { ok: true, records: await getSyncRecords() };
    case "SYNC_APPLICATION":
    case "RETRY_SYNC_RECORD":
      return syncApplication(message);
    default:
      return { ok: false, error: "Unknown extension message." };
  }
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  void handleMessage(message).then(sendResponse).catch((error: unknown) => sendResponse({ ok: false, error: usefulError(error) }));
  return true;
});
