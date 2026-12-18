import { expect, test } from "@playwright/test";
import {
  editTransaction,
  expectMetric,
  fillTransaction,
  goTo,
  saveTransaction,
  seedAndOpen,
  snapshotFixture,
} from "../../support/expenseWorkspace";

test(
  "Current month totals differ from all-time balance after moving an entry",
  { tag: ["@FEAT-001", "@FAC-002"] },
  async ({ page }) => {
    const active = snapshotFixture("fx-active-workspace-december");

    await test.step("Given the workspace has current month and prior month records", async () => {
      await seedAndOpen(page, { snapshot: active });
      await expectMetric(page, "Balance", "$5,465.00");
      await expectMetric(page, "Income", "$4,850.00");
      await expectMetric(page, "Expenses", "$2,095.00");
      await expectMetric(page, "Savings", "$2,755.00");
    });

    await test.step("When an expense from the current month is moved to the prior month", async () => {
      await goTo(page, "Transactions");
      await editTransaction(page, "Winter coat");
      await fillTransaction(page, { date: "2026-11-20" });
      await saveTransaction(page, true);
      await expect(page.getByText("Transaction updated")).toBeVisible();
    });

    await test.step("Then balance stays the same", async () => {
      await goTo(page, "Dashboard");
      await expectMetric(page, "Balance", "$5,465.00");
    });

    await test.step("And current month income, expenses and signed savings are recalculated", async () => {
      await expectMetric(page, "Income", "$4,850.00");
      await expectMetric(page, "Expenses", "$1,795.00");
      await expectMetric(page, "Savings", "$3,055.00");
    });

    await test.step("And the moved expense appears in the recent order for its new month", async () => {
      await goTo(page, "Transactions");
      await expect(page.getByRole("row").filter({ hasText: "Winter coat" })).toContainText("2026-11-20");
      await expect(page.getByText("11 records shown.")).toBeVisible();
    });
  }
);

