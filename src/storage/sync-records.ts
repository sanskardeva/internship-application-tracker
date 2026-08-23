import type { JobApplication } from "../core/model";

export const SYNC_RECORDS_KEY = "applicationSyncRecords";

export type SyncState = "pending" | "synced" | "failed";

export interface ApplicationSyncRecord {
  id: string;
  application: JobApplication;
  state: SyncState;
  createdAt: string;
  updatedAt: string;
  syncedAt?: string;
  lastError?: string;
}

export async function getSyncRecords(): Promise<ApplicationSyncRecord[]> {
  const stored = await chrome.storage.local.get(SYNC_RECORDS_KEY);
  return Array.isArray(stored[SYNC_RECORDS_KEY]) ? stored[SYNC_RECORDS_KEY] as ApplicationSyncRecord[] : [];
}

export async function createSyncRecord(application: JobApplication): Promise<ApplicationSyncRecord> {
  const records = await getSyncRecords();
  const now = new Date().toISOString();
  const record: ApplicationSyncRecord = {
    id: globalThis.crypto.randomUUID(), application, state: "pending", createdAt: now, updatedAt: now
  };
  await chrome.storage.local.set({ [SYNC_RECORDS_KEY]: [...records, record] });
  return record;
}

export async function updateSyncRecord(id: string, updates: Partial<ApplicationSyncRecord>): Promise<ApplicationSyncRecord | undefined> {
  const records = await getSyncRecords();
  let updated: ApplicationSyncRecord | undefined;
  const next = records.map((record) => {
    if (record.id !== id) return record;
    updated = { ...record, ...updates, id: record.id, updatedAt: new Date().toISOString() };
    return updated;
  });
  await chrome.storage.local.set({ [SYNC_RECORDS_KEY]: next });
  return updated;
}

export async function getSyncRecord(id: string): Promise<ApplicationSyncRecord | undefined> {
  return (await getSyncRecords()).find((record) => record.id === id);
}
