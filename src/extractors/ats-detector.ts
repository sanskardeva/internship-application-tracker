import type { ApplicationSource } from "../core/model";

export function detectAts(url: string): ApplicationSource {
  const hostname = new URL(url).hostname.toLowerCase();
  if (hostname === "apply.careers.microsoft.com") return "microsoft";
  if (hostname.endsWith("greenhouse.io") || hostname.endsWith("boards.greenhouse.io")) return "greenhouse";
  if (hostname.endsWith("lever.co") || hostname.endsWith("jobs.lever.co")) return "lever";
  if (hostname.endsWith("ashbyhq.com") || hostname.endsWith("jobs.ashbyhq.com")) return "ashby";
  if (hostname.includes("myworkdayjobs.com") || hostname.includes("workday.com")) return "workday";
  return "generic";
}
