import { expect, type Page, test } from "@playwright/test";
import {
  parseCsv,
  readDownload,
  seedAndOpen,
  snapshotFixture,
} from "../../support/expenseWorkspace";

test(
  "CSV export handles safe, exact and empty workspace modes",
  { tag: ["@FEAT-001", "@FAC-010"] },
  async ({ page }) => {
    let safeRows: string[][] = [];
    let exactRows: string[][] = [];
    let emptyPage: Page;

    await test.step("Given the workspace has committed transactions with commas, quotes, new lines and harmless formula-like text", async () => {
      await seedAndOpen(page, { snapshot: snapshotFixture("fx-active-workspace-december") });
      await page.getByRole("button", { name: "Settings" }).click();
      await expect(page.getByText("CSV downloads")).toBeVisible();
    });

    await test.step("When the user downloads the default CSV", async () => {
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download safe CSV" }).click();
      safeRows = parseCsv(await readDownload(await downloadPromise));
    });

    await test.step("Then the CSV is parseable, newest records come first and formula-like text is neutralized", async () => {
      expect(safeRows[0]).toEqual(["Date", "Type", "Category", "Amount", "Description", "Currency"]);
      expect(safeRows[1]).toEqual(["2026-12-15", "income", "Consulting", "650.00", "Client invoice", "USD"]);
      expect(safeRows[2]).toEqual(["2026-12-14", "expense", "Shopping", "45.00", "'=SUM(A1:A2) gift card", "USD"]);
    });

    await test.step("When the user chooses the warned exact CSV", async () => {
      page.once("dialog", async (dialog) => {
        expect(dialog.message()).toContain("Exact CSV preserves stored text verbatim");
        await dialog.accept();
      });
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download exact CSV" }).click();
      exactRows = parseCsv(await readDownload(await downloadPromise));
    });

    await test.step("Then comma, quote and new line text is preserved exactly", async () => {
      expect(exactRows).toContainEqual(["2026-12-10", "expense", "Food", "249.75", "Cafe \"team\" lunch\nand pantry refill", "USD"]);
      expect(exactRows).toContainEqual(["2026-12-03", "expense", "Groceries", "150.25", "Farmers market, apples", "USD"]);
    });

    await test.step("When an empty workspace is exported", async () => {
      emptyPage = await page.context().newPage();
      await seedAndOpen(emptyPage);
      await emptyPage.getByRole("button", { name: "Settings" }).click();
      await emptyPage.getByRole("button", { name: "Download safe CSV" }).click();
    });

    await test.step("Then the workspace explains that there is nothing to export", async () => {
      await expect(emptyPage.getByText("No records to export")).toBeVisible();
      await expect(emptyPage.getByText("Add transactions before creating a CSV export.")).toBeVisible();
      await emptyPage.close();
    });
  }
);

