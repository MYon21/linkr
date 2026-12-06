import { describe, expect, it } from "vitest";
import { countdownTone, formatClock, isValidTtl, isValidView, remainingMs, TTL_DEFAULT, TTL_OPTIONS, VIEW_DEFAULT, VIEW_OPTIONS } from "../../frontend/linkr/secret/rules";

describe("secret rules", () => {
  it("defaults to a 24 hour link and a 60 second read", () => {
    expect(TTL_DEFAULT).toBe(24 * 3600);
    expect(VIEW_DEFAULT).toBe(60);
  });

  it("offers the listed link expirations and reading times", () => {
    expect(TTL_OPTIONS.map((o) => o.seconds)).toEqual([300, 900, 1800, 3600, 21600, 43200, 86400, 259200, 604800]);
    expect(VIEW_OPTIONS.map((o) => o.seconds)).toEqual([5, 10, 15, 30, 60, 120, 300, 600]);
  });

  it("keeps custom durations inside the limits", () => {
    expect(isValidTtl(299)).toBe(false);
    expect(isValidTtl(7 * 86400)).toBe(true);
    expect(isValidTtl(7 * 86400 + 1)).toBe(false);
    expect(isValidView(4)).toBe(false);
    expect(isValidView(600)).toBe(true);
    expect(isValidView(601)).toBe(false);
  });

  it("colours the countdown lime, cyan, orange, then red for the final 10%", () => {
    expect(countdownTone(51, 100)).toBe("lime");
    expect(countdownTone(50, 100)).toBe("cyan");
    expect(countdownTone(26, 100)).toBe("cyan");
    expect(countdownTone(25, 100)).toBe("orange");
    expect(countdownTone(11, 100)).toBe("orange");
    expect(countdownTone(10, 100)).toBe("red");
    expect(countdownTone(0, 100)).toBe("red");
  });

  it("measures time left against an absolute deadline, so a paused tab gains nothing", () => {
    const deadline = 1_000_000 + 60_000;
    expect(remainingMs(deadline, 1_000_000)).toBe(60_000);
    // The tab slept for 45 seconds without a single tick.
    expect(remainingMs(deadline, 1_045_000)).toBe(15_000);
    expect(remainingMs(deadline, 1_200_000)).toBe(0);
  });

  it("shows the countdown as MM:SS", () => {
    expect(formatClock(60_000)).toBe("01:00");
    expect(formatClock(9_400)).toBe("00:10");
    expect(formatClock(600_000)).toBe("10:00");
    expect(formatClock(0)).toBe("00:00");
  });
});
