import { findLikelyDuplicates } from "../core/duplicates";
import { normalizeApplication, validateApplication } from "../core/normalization";
import type { JobApplication } from "../core/model";

const PENDING_APPLICATIONS_KEY = "pendingApplications";

async function pendingApplications(): Promise<JobApplication[]> {
  const stored = await chrome.storage.local.get(PENDING_APPLICATIONS_KEY);
  return Array.isArray(stored[PENDING_APPLICATIONS_KEY]) ? (stored[PENDING_APPLICATIONS_KEY] as JobApplication[]) : [];
}

chrome.runtime.onMessage.addListener((message: { type?: string; application?: JobApplication; confirmDuplicate?: boolean }, _sender, sendResponse) => {
  const submittedApplication = message.application;
  if (message.type !== "SAVE_LOCAL_APPLICATION" || !submittedApplication) return;

  void (async () => {
    const application = normalizeApplication(submittedApplication);
    const errors = validateApplication(application);
    if (errors.length) return sendResponse({ ok: false, errors });

    const existing = await pendingApplications();
    const duplicates = findLikelyDuplicates(application, existing);
    if (duplicates.length && !message.confirmDuplicate) {
      return sendResponse({ ok: false, duplicates });
    }

    await chrome.storage.local.set({ [PENDING_APPLICATIONS_KEY]: [...existing, application] });
    return sendResponse({ ok: true });
  })();

  return true;
});
