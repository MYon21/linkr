import { describe, expect, it } from "vitest";
import { isLinkConsumed, nextPhase, type DemoEvent, type DemoPhase } from "../../frontend/linkr/demoMachine";

const run = (events: DemoEvent[], from: DemoPhase = "IDLE") => events.reduce(nextPhase, from);

describe("Linkr demo: one message, one link, one read, gone", () => {
  it("walks idle → encrypting → link → recipient → revealed → destroying → destroyed", () => {
    expect(run(["GENERATE"])).toBe("ENCRYPTING");
    expect(run(["GENERATE", "ENCRYPTED"])).toBe("LINK_GENERATED");
    expect(run(["GENERATE", "ENCRYPTED", "OPEN_LINK"])).toBe("RECIPIENT_READY");
    expect(run(["GENERATE", "ENCRYPTED", "OPEN_LINK", "REVEAL"])).toBe("REVEALED");
    expect(run(["GENERATE", "ENCRYPTED", "OPEN_LINK", "REVEAL", "CLOSE"])).toBe("DESTROYING");
    expect(run(["GENERATE", "ENCRYPTED", "OPEN_LINK", "REVEAL", "CLOSE", "FRAGMENTS_DONE"])).toBe("DESTROYED");
  });

  it("opening the link does not reveal the message until the reader asks", () => {
    expect(run(["GENERATE", "ENCRYPTED", "OPEN_LINK"])).not.toBe("REVEALED");
    expect(isLinkConsumed("RECIPIENT_READY")).toBe(false);
  });

  it("marks the link consumed on the first reveal", () => {
    expect(isLinkConsumed("REVEALED")).toBe(true);
  });

  it("refuses a second retrieval after the message is destroyed", () => {
    expect(run(["OPEN_LINK", "REVEAL"], "DESTROYED")).toBe("DESTROYED");
    expect(run(["OPEN_LINK", "REVEAL"], "DESTROYING")).toBe("DESTROYING");
  });

  it("reset restores the composer from any state", () => {
    expect(nextPhase("DESTROYED", "RESET")).toBe("IDLE");
    expect(nextPhase("REVEALED", "RESET")).toBe("IDLE");
  });
});
