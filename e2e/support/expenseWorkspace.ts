import fs from "node:fs";
import path from "node:path";
import { expect, type Download, type Locator, type Page } from "@playwright/test";

const seedPath = path.resolve(
  __dirname,
  "../fixtures/feat-001-personal-expense-management-workspace.seed.json"
);

export const storageKey = "expenseflow.workspace.v1";

export type WorkspaceSnapshot = {
  schemaVersion: number;
  workspaceId: string;
  revision: number;
  transactions: Array<{
    id: string;
    revision: number;
    type: "income" | "expense";
    amount: number;
    date: string;
    categoryId: string;
    description: string;
  }>;
  categories: Array<{
    id: string;
    revision: number;
    name: string;
    type: "income" | "expense";
  }>;
  budgets: Array<{
    categoryId: string;
    revision: number;
    changes: Array<{ month: string; limit: number | null }>;
  }>;
  preferences: {
    revision: number;
    currency: "USD" | "EUR" | "GBP";
    theme: "light" | "dark";
  };
};

type Fixture = {
  id: string;
  clockId?: string;
  rawText?: string;
  snapshot?: WorkspaceSnapshot;
  baseFixtureId?: string;
  [key: string]: unknown;
};

type Clock = {
  id: string;
  now: string;
};

type Seed = {
  fixtures: Fixture[];
  localClocks: Clock[];
  scenarios: Array<{
    name: string;
    fixtureIds: string[];
  }>;
};

let cachedSeed: Seed | null = null;

export function getSeed(): Seed {
  cachedSeed ??= JSON.parse(fs.readFileSync(seedPath, "utf-8")) as Seed;
  return cachedSeed;
}

export function fixture<T extends Fixture = Fixture>(fixtureId: string): T {
  const match = getSeed().fixtures.find((item) => item.id === fixtureId);

  if (!match) {
    throw new Error(`No FEAT-001 fixture found for ${fixtureId}`);
  }

  return match as T;
}

export function snapshotFixture(fixtureId: string): WorkspaceSnapshot {
  const match = fixture(fixtureId);

  if (!match.snapshot) {
    throw new Error(`${fixtureId} does not contain a workspace snapshot`);
  }

  return structuredClone(match.snapshot);
}

export function baseSnapshot(fixtureId: string): WorkspaceSnapshot {
  const match = fixture(fixtureId);
  const baseFixtureId = match.baseFixtureId;

  if (typeof baseFixtureId !== "string") {
    throw new Error(`${fixtureId} does not reference a base fixture`);
  }

  return snapshotFixture(baseFixtureId);
}

export function scenarioFixtures(scenarioName: string): Fixture[] {
  const scenario = getSeed().scenarios.find((item) => item.name === scenarioName);

  if (!scenario) {
    throw new Error(`No FEAT-001 scenario found for ${scenarioName}`);
  }

  return scenario.fixtureIds.map((id) => fixture(id));
}

export function clockNow(clockId = "clock-current-month"): string {
  const clock = getSeed().localClocks.find((item) => item.id === clockId);

  if (!clock) {
    throw new Error(`No FEAT-001 clock found for ${clockId}`);
  }

  return clock.now;
}

export async function seedWorkspace(
  page: Page,
  {
    clockId = "clock-current-month",
    failWrites = false,
    missingLocks = false,
    preserveStorage = false,
    rawText,
    snapshot,
  }: {
    clockId?: string;
    failWrites?: boolean;
    missingLocks?: boolean;
    preserveStorage?: boolean;
    rawText?: string;
    snapshot?: WorkspaceSnapshot;
  } = {}
) {
  const now = clockNow(clockId);

  await page.addInitScript(
    ({ failWrites, missingLocks, now, preserveStorage, rawText, snapshot, storageKey }) => {
      const fixedTime = new Date(now).getTime();
      const NativeDate = Date;

      class FixedDate extends NativeDate {
        constructor(...args: unknown[]) {
          if (args.length === 0) {
            super(fixedTime);
          } else {
            super(...(args as []));
          }
        }

        static now() {
          return fixedTime;
        }
      }

      FixedDate.UTC = NativeDate.UTC;
      FixedDate.parse = NativeDate.parse;
      FixedDate.prototype = NativeDate.prototype;
      window.Date = FixedDate as DateConstructor;

      if (missingLocks) {
        Object.defineProperty(navigator, "locks", {
          configurable: true,
          value: undefined,
        });
      } else {
        Object.defineProperty(navigator, "locks", {
          configurable: true,
          value: {
            request: async (_name: string, _options: unknown, callback: () => unknown) => (
              callback()
            ),
          },
        });
      }

      if (!preserveStorage) {
        localStorage.clear();
        if (typeof rawText === "string") {
          localStorage.setItem(storageKey, rawText);
        } else if (snapshot) {
          localStorage.setItem(storageKey, JSON.stringify(snapshot));
        }
      }

      if (failWrites) {
        const nativeSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function patchedSetItem(key: string, value: string) {
          if (key === storageKey) {
            throw new DOMException("Test write blocked", "QuotaExceededError");
          }

          return nativeSetItem.call(this, key, value);
        };
      }
    },
    { failWrites, missingLocks, now, preserveStorage, rawText, snapshot, storageKey }
  );
}

export async function openWorkspace(page: Page) {
  await page.goto("/");
  await expect(page.getByText("ExpenseFlow")).toBeVisible();
}

export async function seedAndOpen(
  page: Page,
  options: Parameters<typeof seedWorkspace>[1] = {}
) {
  await seedWorkspace(page, options);
  await openWorkspace(page);
}

export async function getStoredWorkspace(page: Page): Promise<WorkspaceSnapshot | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }, storageKey);
}

export function navButton(page: Page, name: string): Locator {
  return page.getByRole("navigation", { name: "Workspace destinations" }).getByRole(
    "button",
    { name }
  );
}

export async function goTo(page: Page, name: string) {
  const headingByDestination: Record<string, string> = {
    Dashboard: "Overview",
    Budgets: "Spending limits",
  };

  await navButton(page, name).click();
  await expect(page.locator("#workspace-heading")).toHaveText(headingByDestination[name] ?? name);
}

export async function expectMetric(page: Page, label: string, value: string) {
  await expect(
    page.locator("article").filter({ hasText: label }).filter({ hasText: value })
  ).toBeVisible();
}

export async function openAddTransaction(page: Page) {
  await page.getByRole("button", { name: "Add transaction" }).first().click();
  await expect(page.getByRole("dialog", { name: "Add transaction" })).toBeVisible();
}

export async function fillTransaction(
  page: Page,
  {
    amount,
    category,
    date,
    description = "",
    type,
  }: {
    amount?: string;
    category?: string;
    date?: string;
    description?: string;
    type?: "Income" | "Expense";
  }
) {
  const dialog = page.getByRole("dialog");

  if (type) {
    await dialog.getByLabel("Type").selectOption({ label: type });
  }

  if (amount !== undefined) {
    await dialog.getByLabel("Amount").fill(amount);
  }

  if (date !== undefined) {
    await dialog.getByLabel("Date").fill(date);
  }

  if (category !== undefined) {
    await dialog.getByLabel("Category").selectOption({ label: category });
  }

  await dialog.getByLabel("Description").fill(description);
}

export async function saveTransaction(page: Page, editing = false) {
  await page
    .getByRole("dialog")
    .getByRole("button", { name: editing ? "Save changes" : "Add transaction" })
    .click();
}

export async function editTransaction(page: Page, name: string) {
  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await expect(page.getByRole("dialog", { name: "Edit transaction" })).toBeVisible();
}

export async function confirmNextDialog(page: Page) {
  page.once("dialog", async (dialog) => {
    await dialog.accept();
  });
}

export function categoryCard(page: Page, name: string): Locator {
  return page.locator("article").filter({ has: page.getByRole("heading", { name }) });
}

export function budgetCard(page: Page, name: string): Locator {
  return page.locator("article").filter({ has: page.getByRole("heading", { name }) });
}

export async function editBudget(page: Page, name: string, amount: string) {
  const card = budgetCard(page, name);
  const edit = card.getByRole("button", { name: `Edit ${name} budget` });

  if (await edit.isVisible()) {
    await edit.click();
  } else {
    await card.getByRole("button", { name: "Set budget" }).click();
  }

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Monthly limit").fill(amount);
  await dialog.getByRole("button", { name: "Save limit" }).click();
}

export async function readDownload(download: Download): Promise<string> {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];

  if (!stream) {
    throw new Error("Download stream was unavailable");
  }

  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString("utf-8");
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (quoted) {
      if (char === '"' && next === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r" && next === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      index += 1;
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

