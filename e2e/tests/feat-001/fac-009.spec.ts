import { expect, test } from "@playwright/test";
import { budgetCard, expectMetric, goTo, seedAndOpen, snapshotFixture } from "../../support/expenseWorkspace";

test(
  "Currency and theme preferences relabel and restore after reload",
  { tag: ["@FEAT-001", "@FAC-009"] },
  async ({ page }) => {
    await test.step("Given the workspace has totals, transactions, charts and budgets", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await expectMetric(page, "Balance", "$5,465.00");
      await goTo(page, "Budgets");
      await expect(budgetCard(page, "Shopping")).toContainText("of $345.00");
    });

    await test.step("When the user changes the workspace currency and theme", async () => {
      await goTo(page, "Settings");
      await page.getByLabel("Currency").selectOption("EUR");
      await expect(page.getByText("Preference saved")).toBeVisible();
      await page.getByRole("button", { name: "Switch theme" }).click();
      await expect(page.getByText("Moon theme is now active.")).toBeVisible();
    });

    await test.step("Then amounts are relabeled in totals, transaction views, charts and budgets without conversion", async () => {
      await goTo(page, "Dashboard");
      await expectMetric(page, "Balance", "€5,465.00");
      await goTo(page, "Transactions");
      await expect(page.getByRole("row").filter({ hasText: "December rent" })).toContainText("-€1,200.00");
      await goTo(page, "Analytics");
      await expect(page.getByRole("row").filter({ hasText: "Dec 2026" }).filter({ hasText: "€2,095.00" })).toBeVisible();
      await goTo(page, "Budgets");
      await expect(budgetCard(page, "Shopping")).toContainText("of €345.00");
    });

    await test.step("And Settings explains that only labels change", async () => {
      await goTo(page, "Settings");
      await expect(page.getByText("Changing currency updates formatting only. Transaction amounts are not converted.")).toBeVisible();
    });

    await test.step("When the workspace is reloaded", async () => {
      await page.reload();
    });

    await test.step("Then the selected currency and theme are restored", async () => {
      await goTo(page, "Settings");
      await expect(page.getByLabel("Currency")).toHaveValue("EUR");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    });
  }
);

