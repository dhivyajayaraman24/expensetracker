import { expect, test } from "@playwright/test";
import { getStoredWorkspace, goTo, seedAndOpen, snapshotFixture } from "../../support/expenseWorkspace";

test(
  "Search and filters narrow transactions and clear without changes",
  { tag: ["@FEAT-001", "@FAC-004"] },
  async ({ page }) => {
    const active = snapshotFixture("fx-active-workspace-december");

    await test.step("Given the workspace has transactions across descriptions, categories, types and dates", async () => {
      await seedAndOpen(page, { snapshot: active });
      await goTo(page, "Transactions");
      await expect(page.getByText("11 of 11 shown")).toBeVisible();
    });

    await test.step("When the user searches by description and category", async () => {
      await page.getByLabel("Search").fill("rent");
      await expect(page.getByText("December rent")).toBeVisible();
      await expect(page.getByText("November rent")).toBeVisible();
      await expect(page.getByText("2 of 11 shown")).toBeVisible();

      await page.getByLabel("Search").fill("shopping");
      await expect(page.getByText("Winter coat")).toBeVisible();
      await expect(page.getByText("=SUM(A1:A2) gift card")).toBeVisible();
      await expect(page.getByText("2 of 11 shown")).toBeVisible();
    });

    await test.step("And combines type, category and inclusive date filters", async () => {
      await page.getByLabel("Search").fill("");
      await page.getByLabel("Type").selectOption({ label: "Expense" });
      await page.getByLabel("Category").selectOption({ label: "Shopping" });
      await page.getByLabel("From").fill("2026-12-12");
      await page.getByLabel("To").fill("2026-12-14");
    });

    await test.step("Then only matching transactions are shown", async () => {
      await expect(page.getByText("Winter coat")).toBeVisible();
      await expect(page.getByText("=SUM(A1:A2) gift card")).toBeVisible();
      await expect(page.getByText("December rent")).toHaveCount(0);
      await expect(page.getByText("2 of 11 shown")).toBeVisible();
    });

    await test.step("When the filters match nothing", async () => {
      await page.getByLabel("Search").fill("submarine");
    });

    await test.step("Then the empty result is explained", async () => {
      await expect(page.getByText("No matching transactions")).toBeVisible();
      await expect(page.getByText("Adjust the composed filters to widen the result set.")).toBeVisible();
    });

    await test.step("When the user clears the filters", async () => {
      await page.getByRole("button", { name: "Clear search and filters" }).first().click();
    });

    await test.step("Then the original results return without changing saved records", async () => {
      await expect(page.getByText("11 of 11 shown")).toBeVisible();
      expect((await getStoredWorkspace(page))?.transactions).toHaveLength(11);
    });
  }
);

