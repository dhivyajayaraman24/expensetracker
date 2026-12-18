import { expect, test } from "@playwright/test";
import {
  navButton,
  openWorkspace,
  seedWorkspace,
  snapshotFixture,
  expectMetric,
} from "../../support/expenseWorkspace";

test(
  "Fresh workspace starts on Dashboard with zero values and no samples",
  { tag: ["@FEAT-001", "@FAC-001"] },
  async ({ page }) => {
    const seed = snapshotFixture("fx-fresh-missing-key");

    await test.step("Given a fresh browser-local expense workspace has no saved samples", async () => {
      await seedWorkspace(page);
      await page.goto("/");
      await expect(page.evaluate(() => localStorage.length)).resolves.toBe(0);
      expect(seed.transactions).toEqual([]);
    });

    await test.step("When the workspace opens", async () => {
      await expect(page.getByText("ExpenseFlow")).toBeVisible();
    });

    await test.step("Then Dashboard is shown without sign-in", async () => {
      await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
      await expect(page.getByText("No account, telemetry or URL data.")).toBeVisible();
      await expect(page.getByText(/sign in/i)).toHaveCount(0);
    });

    await test.step("And balance, income, expenses and savings are all zero", async () => {
      await expectMetric(page, "Balance", "$0.00");
      await expectMetric(page, "Income", "$0.00");
      await expectMetric(page, "Expenses", "$0.00");
      await expectMetric(page, "Savings", "$0.00");
      await expect(page.getByText("No transactions yet")).toBeVisible();
    });

    await test.step("And the first transaction action starts a new transaction", async () => {
      await page.getByRole("button", { name: "Add first transaction" }).click();
      await expect(page.getByRole("dialog", { name: "Add transaction" })).toBeVisible();
    });
  }
);

test(
  "Workspace destinations navigate and show the active module",
  { tag: ["@FEAT-001", "@FAC-001"] },
  async ({ page }) => {
    const destinations = [
      ["Dashboard", "Overview"],
      ["Transactions", "Transactions"],
      ["Categories", "Categories"],
      ["Budgets", "Spending limits"],
      ["Analytics", "Analytics"],
      ["Settings", "Settings"],
    ];

    await test.step("Given a fresh browser-local expense workspace is open", async () => {
      await seedWorkspace(page);
      await openWorkspace(page);
      await expect(page.locator("#workspace-heading")).toHaveText("Overview");
    });

    await test.step("When the user visits Dashboard, Transactions, Categories, Budgets, Analytics and Settings", async () => {
      for (const [destination, heading] of destinations) {
        await navButton(page, destination).click();
        await expect(page.locator("#workspace-heading")).toHaveText(heading);
      }
    });

    await test.step("Then each destination opens inside the workspace", async () => {
      await expect(page.locator("#workspace-main")).toContainText("Settings");
      await expect(page.getByText("Workspace / settings")).toBeVisible();
    });

    await test.step("And the opened destination is indicated as active", async () => {
      for (const [destination] of destinations) {
        await navButton(page, destination).click();
        await expect(navButton(page, destination)).toHaveAttribute("aria-current", "page");
      }
    });
  }
);

