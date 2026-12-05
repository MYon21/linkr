import { expect, test } from "@playwright/test";
import fs from "node:fs";

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", () => {
    throw new Error("Unexpected script dialog");
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("heading", { level: 1, name: /One Message/i })).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("has no horizontal overflow", async ({ page }, testInfo) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  fs.mkdirSync("qa/after", { recursive: true });
  await page.screenshot({ path: `qa/after/${testInfo.project.name}.png`, fullPage: true });
});

test("the holographic demo stays local and can be reset", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The phone demonstration runs at desktop size.");
  await page.waitForFunction(() => document.getElementById("spatial-demo")?.dataset.holoReady === "1");
  const stage = page.locator("#spatial-demo");
  // The phone and panels float continuously, so their boxes never sit still for Playwright's stability check.
  const press = (name: string) => stage.getByRole("button", { name }).click({ force: true });
  await page.getByRole("button", { name: "Experience the Demo" }).click();
  await press("Generate Secure Link");
  await expect(page.getByText("Secure link generated")).toBeVisible();
  await press("End-to-end encryption");
  await expect(page.getByText(/does not send anything/i)).toBeVisible();
  const cardBox = await stage.getByRole("button", { name: "End-to-end encryption" }).boundingBox();
  const phoneBox = await stage.locator(".phone").boundingBox();
  expect(cardBox && phoneBox && cardBox.x + cardBox.width <= phoneBox.x + 2).toBeTruthy();
  await expect(page.getByText("linkr.demo/m/4f9c…#not-a-key")).toBeVisible();
  await press("Show recipient");
  await press("Reveal Secret");
  await expect(page.getByText("Meet at the north gate, 9pm.")).toBeVisible();
  await press("Open the link again");
  await expect(page.getByText(/Retrieval denied/i)).toBeVisible();
  await press("Clear message");
  await expect(page.getByText(/This link can no longer be used/i)).toBeVisible();
  await press("Reset Demo");
  await expect(page.getByLabel("Sample message")).toBeVisible();
});

test("creates, reveals once, and rejects a second read", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The full secret flow runs at desktop size.");
  test.setTimeout(60_000);
  const secret = "north gate — plain text only";
  await page.goto("/create");
  await page.waitForFunction(() => document.documentElement.dataset.linkrReady === "1");
  await page.getByLabel("Private message").fill(secret);
  await page.getByRole("button", { name: "Generate Secure Link" }).click();
  const link = await page.getByLabel("Secure link").inputValue();
  expect(link).toContain("/m/");
  expect(link).toContain("#");

  const id = new URL(link).pathname.split("/").pop()!;
  const status = await page.request.get(`/api/messages/${id}`);
  expect(status.headers()["cache-control"]).toContain("no-store");
  const preview = await status.json();
  expect(preview.state).toBe("available");
  expect(JSON.stringify(preview)).not.toContain("north gate");

  await page.goto(link);
  await expect(page.getByRole("heading", { name: "A message is waiting." })).toBeVisible();
  await page.getByRole("button", { name: "Reveal Message" }).click();
  await expect(page.getByText(secret)).toBeVisible();
  await page.getByRole("button", { name: "Clear message" }).click();
  await expect(page.getByRole("heading", { name: /no longer exists/i })).toBeVisible();

  await page.reload();
  await expect(page.getByText(/already revealed/i)).toBeVisible();
});

test("a wrong password does not consume the message", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Password flow runs at desktop size.");
  test.setTimeout(90_000);
  await page.goto("/create");
  await page.waitForFunction(() => document.documentElement.dataset.linkrReady === "1");
  await page.getByLabel("Private message").fill("hidden meeting");
  await page.getByLabel(/Require a password/).check();
  await page.getByLabel("Password", { exact: true }).fill("correct-horse");
  await page.getByRole("button", { name: "Generate Secure Link" }).click();
  const link = await page.getByLabel("Secure link").inputValue();
  await page.goto(link);
  await page.getByLabel("Password", { exact: true }).fill("wrong-horse");
  await page.getByRole("button", { name: "Reveal Message" }).click();
  await expect(page.getByText(/did not match/i)).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("correct-horse");
  await page.getByRole("button", { name: "Reveal Message" }).click();
  await expect(page.getByText("hidden meeting")).toBeVisible({ timeout: 20_000 });
});
