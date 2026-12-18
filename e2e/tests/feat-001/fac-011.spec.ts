import { expect, test } from "@playwright/test";
import {
  editTransaction,
  expectMetric,
  fillTransaction,
  getStoredWorkspace,
  goTo,
  openAddTransaction,
  saveTransaction,
  seedAndOpen,
  seedWorkspace,
  snapshotFixture,
} from "../../support/expenseWorkspace";

test(
  "Reload, independent tabs, stale edits and failed writes preserve committed data",
  { tag: ["@FEAT-001", "@FAC-011"] },
  async ({ page, context, browser }) => {
    await test.step("Given the workspace has saved records in one browser profile", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await expectMetric(page, "Balance", "$5,465.00");
    });

    await test.step("When the workspace is reopened", async () => {
      await page.reload();
    });

    await test.step("Then the saved records are restored", async () => {
      await expect(page.getByText("Client invoice")).toBeVisible();
      await expect(page.getByText("=SUM(A1:A2) gift card")).toBeVisible();
      await expect(page.getByText("Winter coat")).toBeVisible();
    });

    await test.step("When independent tab changes are saved", async () => {
      await goTo(page, "Transactions");
      const second = await context.newPage();
      await seedWorkspace(second, { preserveStorage: true });
      await second.goto("/");
      await goTo(second, "Transactions");
      await openAddTransaction(second);
      await fillTransaction(second, {
        amount: "12.00",
        category: "Travel",
        date: "2026-12-16",
        description: "Parking",
        type: "Expense",
      });
      await saveTransaction(second);
      await expect(second.getByText("Parking")).toBeVisible();
      await second.close();

      await expect(page.getByText("Parking")).toBeVisible();
      await editTransaction(page, "Cafe \"team\" lunch\nand pantry refill");
      await fillTransaction(page, { description: "Cafe lunch reconciled" });
      await saveTransaction(page, true);
      await expect(page.getByText("Transaction updated")).toBeVisible();
    });

    await test.step("Then both changes persist after refresh", async () => {
      await page.reload();
      await goTo(page, "Transactions");
      await expect(page.getByText("Cafe lunch reconciled")).toBeVisible();
      await expect(page.getByText("Parking")).toBeVisible();
    });

    await test.step("When a stale edit changes the same record", async () => {
      const stale = await context.newPage();
      await seedWorkspace(stale, { preserveStorage: true });
      await stale.goto("/");
      await goTo(stale, "Transactions");
      await editTransaction(stale, "Cafe lunch reconciled");

      await editTransaction(page, "Cafe lunch reconciled");
      await fillTransaction(page, { amount: "251.00" });
      await saveTransaction(page, true);
      await expect(page.getByText("Transaction updated")).toBeVisible();

      await fillTransaction(stale, { amount: "500.00" });
      await saveTransaction(stale, true);
      await expect(stale.getByText("Transaction changed in another tab. Reload and review.")).toBeVisible();
      await stale.close();
    });

    await test.step("Then the stale edit is rejected", async () => {
      const stored = await getStoredWorkspace(page);
      const edited = stored?.transactions.find((item) => item.description === "Cafe lunch reconciled");
      expect(edited?.amount).toBe(25100);
    });

    await test.step("When a write fails", async () => {
      const failingContext = await browser.newContext();
      const failing = await failingContext.newPage();
      await seedAndOpen(failing, {
        failWrites: true,
        snapshot: snapshotFixture("fx-active-workspace-december"),
      });
      await openAddTransaction(failing);
      await fillTransaction(failing, {
        amount: "12.00",
        category: "Travel",
        date: "2026-12-16",
        description: "Failed parking",
        type: "Expense",
      });
      await saveTransaction(failing);
      await expect(failing.getByText("The transaction could not be saved. Your draft is still here.")).toBeVisible();
      await expectMetric(failing, "Balance", "$5,465.00");
      await failingContext.close();
    });

    await test.step("Then committed totals do not change and success is not reported", async () => {
      await expectMetric(page, "Balance", "$5,451.75");
      await expect(page.getByText("Failed parking")).toHaveCount(0);
    });
  }
);

