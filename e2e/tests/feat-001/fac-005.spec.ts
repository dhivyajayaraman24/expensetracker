import { expect, test } from "@playwright/test";
import {
  categoryCard,
  confirmNextDialog,
  editTransaction,
  expectMetric,
  fillTransaction,
  goTo,
  saveTransaction,
  seedAndOpen,
  snapshotFixture,
} from "../../support/expenseWorkspace";

test(
  "Categories keep type rules and linked views after rename or deletion",
  { tag: ["@FEAT-001", "@FAC-005"] },
  async ({ page }) => {
    await test.step("Given the workspace has starter categories and user-created categories", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await goTo(page, "Categories");
      await expect(categoryCard(page, "Food")).toContainText("Expense");
      await expect(categoryCard(page, "Shopping")).toContainText("Expense");
      await expect(categoryCard(page, "Travel")).toContainText("Expense");
      await expect(categoryCard(page, "Bills")).toContainText("Expense");
      await expect(categoryCard(page, "Salary")).toContainText("Income");
      await expect(categoryCard(page, "Groceries")).toContainText("Expense");
      await expect(categoryCard(page, "One time expense")).toContainText("Expense");
    });

    await test.step("When a compatible transaction is assigned to a new category", async () => {
      await goTo(page, "Transactions");
      await editTransaction(page, "Farmers market, apples");
      await expect(page.getByLabel("Category")).toContainText("Groceries");
      await fillTransaction(page, { category: "Groceries" });
      await saveTransaction(page, true);
      await expect(page.getByText("Transaction updated")).toBeVisible();
    });

    await test.step("And that category is renamed", async () => {
      await goTo(page, "Categories");
      const card = categoryCard(page, "Groceries");
      await card.getByRole("button", { name: "Rename Groceries" }).click();
      await page.getByLabel("Category name").fill("Market groceries");
      await page.getByRole("button", { name: "Save name" }).click();
      await expect(page.getByText("Category renamed")).toBeVisible();
    });

    await test.step("Then linked transaction, budget and report views show the new name without changing totals", async () => {
      await goTo(page, "Dashboard");
      await expectMetric(page, "Balance", "$5,465.00");
      await expectMetric(page, "Expenses", "$2,095.00");
      await goTo(page, "Transactions");
      await expect(page.getByRole("row").filter({ hasText: "Farmers market, apples" })).toContainText("Market groceries");
      await goTo(page, "Budgets");
      await expect(page.getByRole("heading", { name: "Market groceries" })).toBeVisible();
      await goTo(page, "Analytics");
      await expect(page.getByRole("row").filter({ hasText: "Market groceries" })).toContainText("$150.25");
    });

    await test.step("When the user tries to delete a referenced category", async () => {
      await goTo(page, "Categories");
      await categoryCard(page, "Market groceries").getByRole("button", { name: "Delete Market groceries" }).click();
    });

    await test.step("Then deletion is blocked", async () => {
      await expect(page.getByText("Category not deleted")).toBeVisible();
      await expect(page.getByText(/Reassign or remove linked transactions/)).toBeVisible();
    });

    await test.step("When the user deletes an unreferenced category", async () => {
      await confirmNextDialog(page);
      await categoryCard(page, "One time expense").getByRole("button", { name: "Delete One time expense" }).click();
      await expect(page.getByText("Category deleted")).toBeVisible();
    });

    await test.step("Then the category is removed from compatible choices", async () => {
      await goTo(page, "Transactions");
      await page.getByRole("button", { name: "Add transaction" }).click();
      await expect(page.getByRole("dialog").getByLabel("Category")).not.toContainText("One time expense");
    });
  }
);

