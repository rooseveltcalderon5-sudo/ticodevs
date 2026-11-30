import { describe, expect, it } from "vitest";
import { computeEligibility } from "@/lib/permanence";

const now = new Date("2026-06-20T12:00:00Z");

describe("15-day permanence rule", () => {
  it("blocks return one millisecond before exactly 30 days from expulsion", () => {
    const r = computeEligibility([{ joined_at: "2026-01-01T12:00:00Z", left_at: "2026-01-31T12:00:00Z" }], new Date("2026-03-02T11:59:59.999Z"));
    expect(r.eligible).toBe(false);
    expect(r.returnAt?.toISOString()).toBe("2026-03-02T12:00:00.000Z");
    expect(r.returnRemainingMs).toBe(1);
  });
  it("allows return eligibility exactly 30 days from expulsion", () => {
    expect(computeEligibility([{ joined_at: "2026-01-01T12:00:00Z", left_at: "2026-01-31T12:00:00Z" }], new Date("2026-03-02T12:00:00Z")).eligible).toBe(true);
  });
  it("allows someone with no projects", () => {
    expect(computeEligibility([], now).eligible).toBe(true);
  });
  it("does not start the 15 days until actual entry", () => {
    const r = computeEligibility([{ joined_at: null }], now);
    expect(r.eligibleAt).toBe(null);
    expect(r.pendingEntry).toBe(true);
    expect(r.eligible).toBe(false);
  });
  it("blocks a new project 10 days after joining", () => {
    const r = computeEligibility([{ joined_at: "2026-06-10T12:00:00Z" }], now);
    expect(r.eligible).toBe(false);
    expect(r.eligibleAt?.toISOString()).toBe("2026-06-25T12:00:00.000Z");
  });
  it("allows a new project once 15 days have passed", () => {
    expect(computeEligibility([{ joined_at: "2026-06-05T12:00:00Z" }], now).eligible).toBe(true);
  });
  it("counts from the most recent join", () => {
    const r = computeEligibility([{ joined_at: "2026-05-01T12:00:00Z" }, { joined_at: "2026-06-15T12:00:00Z" }], now);
    expect(r.eligible).toBe(false);
  });
  it("blocks a second project from the same application on the same day", () => {
    expect(computeEligibility([{ joined_at: "2026-06-20T11:00:00Z" }], now).eligible).toBe(false);
  });
});
