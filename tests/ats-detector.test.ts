import { describe, expect, it } from "vitest";
import { detectAts } from "../src/extractors/ats-detector";

describe("detectAts", () => {
  it.each([
    ["https://apply.careers.microsoft.com/careers?query=intern", "microsoft"],
    ["https://boards.greenhouse.io/acme/jobs/1", "greenhouse"],
    ["https://jobs.lever.co/acme/abc", "lever"],
    ["https://jobs.ashbyhq.com/acme/123", "ashby"],
    ["https://acme.myworkdayjobs.com/en-US/careers/job/1", "workday"],
    ["https://careers.example.com/jobs/1", "generic"]
  ] as const)("recognizes %s", (url, source) => {
    expect(detectAts(url)).toBe(source);
  });
});
