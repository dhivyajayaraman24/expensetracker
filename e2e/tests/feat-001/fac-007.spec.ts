import { expect, test } from "@playwright/test";
import {
  budgetCard,
  categoryCard,
  confirmNextDialog,
  editBudget,
  goTo,
  seedAndOpen,
  seedWorkspace,
  snapshotFixture,
} from "../../support/expenseWorkspace";

test(
  "Budget history survives edits, rolls forward and can be removed",
  { tag: ["@FEAT-001", "@FAC-007"] },
  async ({ page, context }) => {
    await test.step("Given the workspace has earlier budget limits and a selected next month", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await goTo(page, "Budgets");
      await expect(page.getByText("December 2026")).toBeVisible();
    });

    await test.step("When a current limit is revised", async () => {
      await editBudget(page, "Food", "300.00");
      await expect(page.getByText("Budget saved")).toBeVisible();
    });

    await test.step("Then the revised limit carries to the next month with zero spend when there are no matching expenses", async () => {
      const rollover = await context.newPage();
      await seedWorkspace(rollover, {
        clockId: "clock-rollover-next-month",
        preserveStorage: true,
      });
      await rollover.goto("/");
      page = rollover;
      await goTo(page, "Budgets");
      await expect(page.getByText("January 2027")).toBeVisible();
      await expect(budgetCard(page, "Food")).toContainText("$0.00");
      await expect(budgetCard(page, "Food")).toContainText("of $300.00");
    });

    await test.step("And earlier limits remain available for prior month review", async () => {
      await page.getByRole("textbox", { name: "Budget month" }).fill("2026-10");
      await expect(budgetCard(page, "Food")).toContainText("of $275.00");
    });

    await test.step("When a budget with no earlier effective limits is stopped", async () => {
      await page.getByRole("textbox", { name: "Budget month" }).fill("2027-01");
      await editBudget(page, "One time expense", "50.00");
      await expect(page.getByText("Budget saved")).toBeVisible();
      await confirmNextDialog(page);
      await budgetCard(page, "One time expense").getByRole("button", { name: "Stop One time expense budget" }).click();
      await expect(page.getByText("Budget stopped")).toBeVisible();
    });

    await test.step("Then its category can still be deleted when it has no transactions", async () => {
      await goTo(page, "Categories");
      await confirmNextDialog(page);
      await categoryCard(page, "One time expense").getByRole("button", { name: "Delete One time expense" }).click();
      await expect(page.getByText("Category deleted")).toBeVisible();
    });

    await test.step("When retained budget history is confirmed for deletion", async () => {
      await goTo(page, "Budgets");
      await confirmNextDialog(page);
      await budgetCard(page, "Medical").getByRole("button", { name: "Delete all Medical budget history" }).click();
      await expect(page.getByText("Budget history deleted")).toBeVisible();
    });

    await test.step("Then remaining budget references are removed and an otherwise unused category can be deleted", async () => {
      await goTo(page, "Categories");
      await expect(categoryCard(page, "Medical")).toContainText("No budget references.");
      await confirmNextDialog(page);
      await categoryCard(page, "Medical").getByRole("button", { name: "Delete Medical" }).click();
      await expect(page.getByText("Category deleted")).toBeVisible();
    });
  }
);

