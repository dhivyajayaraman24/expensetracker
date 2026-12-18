import { expect, test } from "@playwright/test";
import { budgetCard, editBudget, goTo, seedAndOpen, snapshotFixture } from "../../support/expenseWorkspace";

test(
  "Budget limits validate amounts and show below, reached and exceeded states",
  { tag: ["@FEAT-001", "@FAC-006"] },
  async ({ page }) => {
    await test.step("Given the workspace has expense categories with matching current month spending", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await goTo(page, "Budgets");
      await expect(page.getByText("December 2026")).toBeVisible();
    });

    await test.step("When the user sets positive monthly limits", async () => {
      await editBudget(page, "Groceries", "200.00");
      await expect(page.getByText("Budget saved")).toBeVisible();
      await editBudget(page, "Shopping", "345.00");
      await expect(page.getByText("Budget saved")).toBeVisible();
      await editBudget(page, "Travel", "125.00");
      await expect(page.getByText("Budget saved")).toBeVisible();
    });

    await test.step("Then spend and progress update for each matching expense", async () => {
      await expect(budgetCard(page, "Groceries")).toContainText("$150.25");
      await expect(budgetCard(page, "Groceries")).toContainText("of $200.00");
      await expect(budgetCard(page, "Shopping")).toContainText("$345.00");
      await expect(budgetCard(page, "Travel")).toContainText("$150.00");
    });

    await test.step("And below limit, exactly reached and exceeded statuses are distinguishable", async () => {
      await expect(budgetCard(page, "Groceries")).toContainText("Below limit");
      await expect(budgetCard(page, "Shopping")).toContainText("Limit reached");
      await expect(budgetCard(page, "Travel")).toContainText("Exceeded");
    });

    await test.step("When the user enters a missing, nonnumeric, zero or negative limit", async () => {
      for (const value of ["", "abc", "0", "-5"]) {
        await budgetCard(page, "Bills").getByRole("button", { name: "Set budget" }).click();
        await page.getByRole("dialog").getByLabel("Monthly limit").fill(value);
        await page.getByRole("dialog").getByRole("button", { name: "Save limit" }).click();
        await expect(page.getByText(/Money text must be a decimal|positive safe integer/)).toBeVisible();
        await page.getByRole("button", { name: "Cancel" }).click();
      }
    });

    await test.step("Then the budget is not saved and a corrective error is shown", async () => {
      await expect(budgetCard(page, "Bills")).toContainText("No limit");
      await expect(budgetCard(page, "Bills")).toContainText("Not active");
    });
  }
);

