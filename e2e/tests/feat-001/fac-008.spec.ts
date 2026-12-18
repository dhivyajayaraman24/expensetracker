import { expect, test } from "@playwright/test";
import {
  editTransaction,
  fillTransaction,
  goTo,
  saveTransaction,
  seedAndOpen,
  snapshotFixture,
} from "../../support/expenseWorkspace";

test(
  "Reports expose exact month points, leading category and empty periods",
  { tag: ["@FEAT-001", "@FAC-008"] },
  async ({ page }) => {
    await test.step("Given the workspace has reporting records in the selected month window", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await goTo(page, "Analytics");
      await expect(page.getByRole("textbox", { name: "Reporting month" })).toHaveValue("2026-12");
    });

    await test.step("When the user inspects the monthly chart and category report", async () => {
      await expect(page.getByRole("img", { name: "Income by reporting month" })).toBeVisible();
      await expect(page.getByRole("img", { name: "Expenses by reporting month" })).toBeVisible();
      await expect(page.getByRole("img", { name: "Spending by category for December 2026" })).toBeVisible();
    });

    await test.step("Then the month values are correct", async () => {
      await expect(page.getByRole("row").filter({ hasText: "Dec 2026" }).filter({ hasText: "$4,850.00" })).toBeVisible();
      await expect(page.getByRole("row").filter({ hasText: "Dec 2026" }).filter({ hasText: "$2,095.00" })).toBeVisible();
    });

    await test.step("And the leading expense category name and value are shown", async () => {
      await expect(page.locator("section").filter({ hasText: "Top category" })).toContainText("Bills");
      await expect(page.locator("section").filter({ hasText: "Top category" })).toContainText("$1,200.00");
    });

    await test.step("When a reported transaction is edited", async () => {
      await goTo(page, "Transactions");
      await editTransaction(page, "December rent");
      await fillTransaction(page, { amount: "900.00" });
      await saveTransaction(page, true);
      await expect(page.getByText("Transaction updated")).toBeVisible();
    });

    await test.step("Then the chart and category values change accordingly", async () => {
      await goTo(page, "Analytics");
      await expect(page.getByRole("row").filter({ hasText: "Dec 2026" }).filter({ hasText: "$1,795.00" })).toBeVisible();
      await expect(page.locator("section").filter({ hasText: "Top category" })).toContainText("$900.00");
    });

    await test.step("When the selected period has no records", async () => {
      await page.getByRole("textbox", { name: "Reporting month" }).fill("2026-06");
    });

    await test.step("Then the empty report state explains why no chart data is shown", async () => {
      await expect(page.getByText("No income in this span")).toBeVisible();
      await expect(page.getByText("No expenses in this span")).toBeVisible();
      await expect(page.getByText("No category spending in this period")).toBeVisible();
    });
  }
);

