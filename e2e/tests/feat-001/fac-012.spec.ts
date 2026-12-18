import { expect, test } from "@playwright/test";
import {
  fixture,
  parseCsv,
  readDownload,
  seedAndOpen,
  seedWorkspace,
  snapshotFixture,
  storageKey,
} from "../../support/expenseWorkspace";

test(
  "Read-only and recovery states protect browser-local data",
  { tag: ["@FEAT-001", "@FAC-012"] },
  async ({ page, context }) => {
    await test.step("Given exclusive workspace locks are unavailable for a readable workspace", async () => {
      await seedAndOpen(page, {
        missingLocks: true,
        snapshot: snapshotFixture("fx-active-workspace-december"),
      });
      await expect(page.getByRole("status").getByText("Read-only workspace")).toBeVisible();
    });

    await test.step("When the user views records and downloads CSV", async () => {
      await expect(page.getByText("Client invoice")).toBeVisible();
      await page.getByRole("button", { name: "Settings" }).click();
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download safe CSV" }).click();
      const rows = parseCsv(await readDownload(await downloadPromise));
      expect(rows[1]).toContain("Client invoice");
    });

    await test.step("Then viewing and export still work", async () => {
      await expect(page.getByText("Export initiated")).toBeVisible();
    });

    await test.step("And creating, editing, deleting and resetting are unavailable", async () => {
      await expect(page.getByLabel("Currency")).toBeDisabled();
      await page.getByRole("button", { name: "Transactions" }).click();
      await page.getByRole("button", { name: "Add transaction" }).click();
      await page.getByRole("dialog").getByLabel("Amount").fill("1.00");
      await page.getByRole("dialog").getByLabel("Category").selectOption({ label: "Food" });
      await page.getByRole("dialog").getByRole("button", { name: "Add transaction" }).click();
      await expect(page.getByText("Exclusive Web Locks are unavailable; workspace is read-only.")).toBeVisible();
    });

    await test.step("Given the saved workspace text is unreadable or uses an unsupported schema", async () => {
      const recovery = fixture("fx-recovery-unreadable-raw");
      const recoveryPage = await context.newPage();
      await seedAndOpen(recoveryPage, { rawText: recovery.rawText as string });
      await expect(recoveryPage.getByText("Recovery download")).toBeVisible();
      await recoveryPage.close();
    });

    await test.step("When recovery is offered", async () => {
      const recovery = fixture("fx-recovery-unknown-schema-raw");
      await page.close();
      page = await context.newPage();
      await seedAndOpen(page, { rawText: recovery.rawText as string });
      await expect(page.getByText("Recovery download")).toBeVisible();
    });

    await test.step("Then raw download is available", async () => {
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download raw text" }).click();
      const text = await readDownload(await downloadPromise);
      expect(text).toBe(fixture("fx-recovery-unknown-schema-raw").rawText);
    });

    await test.step("And confirmed reset clears the unreadable value only when it has not been repaired meanwhile", async () => {
      const resetPage = await context.newPage();
      const rawText = fixture("fx-recovery-unreadable-raw").rawText as string;
      await seedAndOpen(resetPage, { rawText });
      await resetPage.getByRole("button", { name: "Download raw text" }).click();
      resetPage.once("dialog", async (dialog) => {
        await dialog.accept();
      });
      await resetPage.getByRole("button", { name: "Reset local data" }).click();
      await expect(resetPage.getByText("Workspace reset")).toBeVisible();
      await expect(resetPage.evaluate((key) => localStorage.getItem(key), storageKey)).resolves.toBeNull();

      const racePage = await context.newPage();
      await seedWorkspace(racePage, { rawText });
      await racePage.goto("/");
      await racePage.evaluate(
        ({ key, snapshot }) => localStorage.setItem(key, JSON.stringify(snapshot)),
        { key: storageKey, snapshot: snapshotFixture("fx-active-workspace-december") }
      );
      await racePage.getByRole("button", { name: "Download raw text" }).click();
      racePage.once("dialog", async (dialog) => {
        await dialog.accept();
      });
      await racePage.getByRole("button", { name: "Reset local data" }).click();
      await expect(racePage.getByText("Workspace changed before reset. Reload and review.")).toBeVisible();
      await expect(racePage.evaluate((key) => localStorage.getItem(key), storageKey)).resolves.toContain("ws-feat-001-active");
      await resetPage.close();
      await racePage.close();
    });
  }
);

