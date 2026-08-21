import type { JobApplication, ExtractionResult } from "../core/model";

const form = document.querySelector<HTMLFormElement>("#application-form")!;
const trackButton = document.querySelector<HTMLButtonElement>("#track-button")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-button")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;
const source = document.querySelector<HTMLElement>("#source")!;
let extractedMetadata: Pick<JobApplication, "source" | "detectedAt"> | undefined;
let confirmDuplicate = false;

function setMessage(text: string, kind: "" | "error" | "success" = ""): void {
  message.textContent = text;
  message.className = `message ${kind}`;
}

function formField(name: string): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  return form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
}

function populate(application: JobApplication): void {
  (["role", "company", "industry", "location", "applyDate", "openDate", "deadline", "status", "jobUrl", "notes"] as const).forEach((name) => {
    formField(name).value = application[name];
  });
  source.textContent = application.source;
  extractedMetadata = { source: application.source, detectedAt: application.detectedAt };
  form.hidden = false;
  confirmDuplicate = false;
  saveButton.textContent = "Save Local Record";
}

async function messageCurrentTab(messagePayload: { type: string }): Promise<{ ok: boolean; result?: ExtractionResult; error?: string }> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab.id) throw new Error("No active tab is available.");

  try {
    return await chrome.tabs.sendMessage(tab.id, messagePayload);
  } catch {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content/content.js"] });
    return await chrome.tabs.sendMessage(tab.id, messagePayload);
  }
}

trackButton.addEventListener("click", async () => {
  trackButton.disabled = true;
  setMessage("Reading the current page…");
  try {
    const response = await messageCurrentTab({ type: "TRACK_CURRENT_APPLICATION" });
    if (!response.ok || !response.result) throw new Error(response.error ?? "Could not extract this page.");
    populate(response.result.application);
    setMessage(`Review the extracted details (${response.result.confidence} confidence).`);
  } catch (error) {
    setMessage(error instanceof Error ? error.message : "This page cannot be read. Try a job page instead.", "error");
  } finally {
    trackButton.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!extractedMetadata) return;

  const values = new FormData(form);
  const application: JobApplication = {
    role: String(values.get("role") ?? ""), company: String(values.get("company") ?? ""), industry: String(values.get("industry") ?? ""),
    location: String(values.get("location") ?? ""), applyDate: String(values.get("applyDate") ?? ""), openDate: String(values.get("openDate") ?? ""),
    deadline: String(values.get("deadline") ?? ""), status: String(values.get("status") ?? "Applied") as JobApplication["status"],
    jobUrl: String(values.get("jobUrl") ?? ""), notes: String(values.get("notes") ?? ""), ...extractedMetadata
  };
  saveButton.disabled = true;
  try {
    const response = await chrome.runtime.sendMessage({ type: "SAVE_LOCAL_APPLICATION", application, confirmDuplicate });
    if (response.ok) {
      setMessage("Saved locally. Google Sheets sync will be added in Stage 2.", "success");
      confirmDuplicate = false;
      saveButton.textContent = "Save Local Record";
    } else if (response.duplicates) {
      confirmDuplicate = true;
      saveButton.textContent = "Save Anyway";
      setMessage(`Likely duplicate: ${response.duplicates[0].reasons.join("; ")}. Review it, then choose Save Anyway to keep both.`, "error");
    } else {
      setMessage((response.errors as string[] | undefined)?.join(" ") ?? "Could not save this record.", "error");
    }
  } finally {
    saveButton.disabled = false;
  }
});
