import { expect, test } from "@playwright/test";
import fs from "node:fs";

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("heading", { level: 1, name: /One Link/i })).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("has no horizontal overflow", async ({ page }, testInfo) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  fs.mkdirSync("qa/after", { recursive: true });
  await page.screenshot({
    path: `qa/after/${testInfo.project.name}.png`,
    fullPage: true,
  });
});

test("navigation, demo, and start preview work", async ({ page }, testInfo) => {
  const compact = ["mobile", "small", "tablet"].includes(testInfo.project.name);

  if (compact) {
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Features" }).click();
  } else {
    await page.getByRole("link", { name: "Features" }).first().focus();
    await page.keyboard.press("Enter");
  }
  await expect(page.locator("#features")).toBeInViewport();

  await page.getByRole("link", { name: "Watch Demo" }).click();
  await expect(page.locator("#demo")).toBeInViewport();
  await page.getByRole("button", { name: "My Store" }).click();
  const preview = page.getByRole("region", { name: "Sample preview" });
  await expect(preview.getByRole("heading", { name: "My Store" })).toBeVisible();
  await expect(preview).toBeVisible();
  await preview.getByRole("button", { name: "Add sample item" }).click();
  await expect(preview.getByText("Added on this page")).toBeVisible();
  await preview.getByRole("button", { name: "Back to links" }).click();
  await expect(preview).toBeHidden();

  const start = page.getByRole("button", { name: /Get Started Free/i }).first();
  await start.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.getByLabel("Hub name").fill("marlonyon");
  await page.getByRole("button", { name: "Create preview" }).click();
  await expect(dialog.getByText("linkr.app/marlonyon")).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("option", { name: "Lime" }).click();
  await expect(page.getByRole("option", { name: "Lime" })).toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "Show detail" }).first().click();
  await expect(page.getByText("The phone above is the hub.")).toBeVisible();
  await page.getByRole("button", { name: "Share Anywhere" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  await page.getByRole("button", { name: "Use Businesses" }).click();
  await expect(page.getByRole("option", { name: "Midnight" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
