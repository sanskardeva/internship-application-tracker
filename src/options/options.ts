import type { ApplicationSyncRecord } from "../storage/sync-records";
import type { TrackerSettings } from "../settings";

const form = document.querySelector<HTMLFormElement>("#settings-form")!;
const spreadsheetId = document.querySelector<HTMLInputElement>("#spreadsheet-id")!;
const sheetName = document.querySelector<HTMLInputElement>("#sheet-name")!;
const connectButton = document.querySelector<HTMLButtonElement>("#connect-button")!;
const disconnectButton = document.querySelector<HTMLButtonElement>("#disconnect-button")!;
const testButton = document.querySelector<HTMLButtonElement>("#test-button")!;
const oauthState = document.querySelector<HTMLElement>("#oauth-state")!;
const message = document.querySelector<HTMLElement>("#message")!;
const recordsContainer = document.querySelector<HTMLElement>("#sync-records")!;

function setMessage(value: string, kind: "" | "error" | "success" = ""): void {
  message.textContent = value;
  message.className = `message ${kind}`;
}

async function saveSettings(): Promise<boolean> {
  const response = await chrome.runtime.sendMessage({
    type: "SAVE_SETTINGS", settings: { spreadsheetId: spreadsheetId.value, sheetName: sheetName.value }
  });
  if (!response.ok) {
    setMessage(response.error ?? "Could not save settings.", "error");
    return false;
  }
  const settings = response.settings as TrackerSettings;
  spreadsheetId.value = settings.spreadsheetId;
  sheetName.value = settings.sheetName;
  return true;
}

async function loadRecords(): Promise<void> {
  const response = await chrome.runtime.sendMessage({ type: "GET_SYNC_RECORDS" });
  const records = ((response.records ?? []) as ApplicationSyncRecord[]).filter((record) => record.state !== "synced");
  recordsContainer.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "help";
    empty.textContent = "No applications are waiting to sync.";
    recordsContainer.append(empty);
    return;
  }
  records.forEach((record) => {
    const row = document.createElement("div");
    row.className = "record";
    const summary = document.createElement("p");
    const title = document.createElement("strong");
    title.textContent = `${record.application.company} — ${record.application.role}`;
    const detail = document.createElement("small");
    detail.textContent = record.lastError ?? record.state;
    summary.append(title, document.createElement("br"), detail);
    const retry = document.createElement("button");
    retry.className = "secondary";
    retry.textContent = "Retry";
    retry.addEventListener("click", async () => {
      retry.disabled = true;
      const confirmDuplicate = retry.dataset.confirmDuplicate === "true";
      const result = await chrome.runtime.sendMessage({ type: "RETRY_SYNC_RECORD", syncRecordId: record.id, confirmDuplicate });
      if (result.duplicates) {
        retry.dataset.confirmDuplicate = "true";
        retry.textContent = "Add Anyway";
        retry.disabled = false;
        setMessage(`This application may already exist (${result.duplicates[0].reasons.join("; ")}). Choose Add Anyway to override.`, "error");
      } else {
        setMessage(result.ok ? "Application synchronized successfully." : result.error ?? "Retry did not complete.", result.ok ? "success" : "error");
        await loadRecords();
      }
    });
    row.append(summary, retry);
    recordsContainer.append(row);
  });
}

async function load(): Promise<void> {
  document.querySelector<HTMLElement>("#redirect-uri")!.textContent = chrome.identity.getRedirectURL("google-oauth");
  const response = await chrome.runtime.sendMessage({ type: "GET_SETTINGS" });
  spreadsheetId.value = response.settings.spreadsheetId;
  sheetName.value = response.settings.sheetName;
  oauthState.textContent = response.oauthConfigured
    ? "OAuth is configured. This browser will use its supported Google authorization flow when you connect."
    : "OAuth is not configured in this build. Follow docs/google-sheets-integration.md, then rebuild.";
  connectButton.disabled = !response.oauthConfigured;
  testButton.disabled = !response.oauthConfigured;
  await loadRecords();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (await saveSettings()) setMessage("Settings saved locally.", "success");
});

connectButton.addEventListener("click", async () => {
  connectButton.disabled = true;
  setMessage("Connecting to Google…");
  try {
    if (!(await saveSettings())) return;
    const response = await chrome.runtime.sendMessage({ type: "CONNECT_GOOGLE" });
    const success = response.headerRow
      ? `Connection successful. Tracker headers found on row ${response.headerRow}.`
      : "Google authorization succeeded. Enter your spreadsheet URL and use Test Connection to verify the tracker.";
    setMessage(response.ok ? success : response.error, response.ok ? "success" : "error");
  } catch {
    setMessage("Could not contact the extension. Reload it in edge://extensions and reopen settings.", "error");
  } finally {
    connectButton.disabled = false;
  }
});

disconnectButton.addEventListener("click", async () => {
  const response = await chrome.runtime.sendMessage({ type: "DISCONNECT_GOOGLE" });
  setMessage(response.ok ? "Google account disconnected." : response.error, response.ok ? "success" : "error");
});

testButton.addEventListener("click", async () => {
  if (!(await saveSettings())) return;
  setMessage("Checking spreadsheet and headers…");
  const response = await chrome.runtime.sendMessage({ type: "TEST_CONNECTION" });
  setMessage(response.ok ? `Connection successful. Tracker headers found on row ${response.headerRow}.` : response.error, response.ok ? "success" : "error");
});

void load();
