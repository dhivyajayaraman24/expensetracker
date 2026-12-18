import { expect, test } from "@playwright/test";
import {
  confirmNextDialog,
  editTransaction,
  expectMetric,
  fillTransaction,
  getStoredWorkspace,
  goTo,
  openAddTransaction,
  saveTransaction,
  seedAndOpen,
  snapshotFixture,
} from "../../support/expenseWorkspace";

test(
  "Transaction changes update views without duplicating records",
  { tag: ["@FEAT-001", "@FAC-003"] },
  async ({ page }) => {
    await test.step("Given the workspace has compatible income and expense categories", async () => {
      await seedAndOpen(page);
      await openAddTransaction(page);
      await expect(page.getByLabel("Category")).toContainText("Food");
      await page.getByLabel("Type").selectOption({ label: "Income" });
      await expect(page.getByLabel("Category")).toContainText("Salary");
      await page.getByRole("button", { name: "Cancel" }).click();
    });

    await test.step("When the user adds valid income and expense records", async () => {
      await openAddTransaction(page);
      await fillTransaction(page, {
        amount: "1250.00",
        category: "Salary",
        date: "2026-12-18",
        description: "Project payment",
        type: "Income",
      });
      await saveTransaction(page);
      await expect(page.getByText("Project payment")).toBeVisible();

      await openAddTransaction(page);
      await fillTransaction(page, {
        amount: "80.50",
        category: "Food",
        date: "2026-12-18",
        description: "Dinner",
        type: "Expense",
      });
      await saveTransaction(page);
      await expect(page.getByText("Dinner")).toBeVisible();
    });

    await test.step("And edits one saved record", async () => {
      await goTo(page, "Transactions");
      await editTransaction(page, "Dinner");
      await fillTransaction(page, { amount: "75.25", description: "Dinner and tip" });
      await saveTransaction(page, true);
      await expect(page.getByText("Dinner and tip")).toBeVisible();
      await expect(page.getByText("Dinner", { exact: true })).toHaveCount(0);
    });

    await test.step("And deletes one saved record", async () => {
      await confirmNextDialog(page);
      await page.getByRole("button", { name: "Delete Project payment" }).click();
      await expect(page.getByText("Transaction deleted")).toBeVisible();
    });

    await test.step("Then the affected totals, lists, budgets and reports update without a reload", async () => {
      await goTo(page, "Dashboard");
      await expectMetric(page, "Balance", "-$75.25");
      await expectMetric(page, "Expenses", "$75.25");
      await expect(page.getByText("Dinner and tip")).toBeVisible();

      await goTo(page, "Budgets");
      await expect(page.getByLabel(/Food spent \$75\.25/)).toBeVisible();

      await goTo(page, "Analytics");
      await expect(page.getByRole("row").filter({ hasText: "Food" })).toContainText("$75.25");
    });

    await test.step("And no duplicate saved record is created by the edit", async () => {
      const stored = await getStoredWorkspace(page);
      expect(stored?.transactions).toHaveLength(1);
      expect(stored?.transactions[0].description).toBe("Dinner and tip");
    });
  }
);

test(
  "Invalid transactions show corrective errors and do not save",
  { tag: ["@FEAT-001", "@FAC-003"] },
  async ({ page }) => {
    await test.step("Given the user is adding transactions in a writable workspace", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await goTo(page, "Transactions");
      await expect(page.getByText("11 records shown.")).toBeVisible();
    });

    await test.step("When required values are missing, amounts are not positive, dates are invalid or categories do not match the transaction type", async () => {
      await openAddTransaction(page);
      await saveTransaction(page);
      await expect(page.getByText("Enter an amount.")).toBeVisible();
      await expect(page.getByText("Choose a matching category.")).toBeVisible();

      await fillTransaction(page, {
        amount: "0",
        category: "Food",
        date: "2026-12-18",
        type: "Expense",
      });
      await saveTransaction(page);
      await expect(page.getByText("Amount must be a positive safe integer in hundredths.")).toBeVisible();

      await fillTransaction(page, { amount: "10.00" });
      await page.getByLabel("Date").evaluate((input: HTMLInputElement) => {
        input.value = "2026-02-30";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await saveTransaction(page);
      await expect(page.getByText(/valid|date/i)).toBeVisible();

      await fillTransaction(page, { date: "2026-12-18", type: "Income" });
      await saveTransaction(page);
    });

    await test.step("Then corrective errors explain what must change", async () => {
      await expect(page.getByText("Choose a matching category.")).toBeVisible();
    });

    await test.step("And the saved workspace remains unchanged", async () => {
      const stored = await getStoredWorkspace(page);
      expect(stored?.transactions).toHaveLength(11);
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect(page.getByText("11 records shown.")).toBeVisible();
    });
  }
);

