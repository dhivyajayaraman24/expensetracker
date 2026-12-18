import { expect, test } from "@playwright/test";
import { findRequest, requestsForScenario } from "../../support/foundationSeed";

const scenarioName =
  "Packaged entry page delivers ExpenseFlow HTML and its bundled asset";

test(
  scenarioName,
  { tag: ["@FEAT-000", "@FAC-001"] },
  async ({ page }) => {
    const requests = requestsForScenario(scenarioName);
    const entryRequest = findRequest(requests, "req-feat-000-entry-html");
    const assetRequest = findRequest(requests, "req-feat-000-referenced-asset");
    let html = "";
    let referencedAssetPath = "";

    await test.step(
      "Given the ExpenseFlow application has been packaged for preview",
      async () => {
        const response = await page.request.get("/api/health");

        expect(response.status()).toBe(200);
        expect(await response.json()).toEqual({ status: "ok" });
      }
    );

    await test.step(
      "When a visitor requests the application entry page over HTTP",
      async () => {
        const response = await page.request.get(entryRequest.path!);

        expect(response.status()).toBe(entryRequest.expected.status);
        html = await response.text();
        expect(response.headers()["content-type"]).toContain(
          entryRequest.expected.contentTypeIncludes
        );
      }
    );

    await test.step(
      "Then the response is successful ExpenseFlow HTML",
      async () => {
        expect(html).toContain(entryRequest.expected.bodyIncludes);
      }
    );

    await test.step(
      "And a bundled asset referenced by that HTML is requested over HTTP",
      async () => {
        const assetMatch = html.match(
          /<(?:script|link)\b[^>]+(?:src|href)="([^"]+)"/i
        );

        expect(assetMatch?.[1]).toBeTruthy();
        referencedAssetPath = new URL(assetMatch![1], "http://127.0.0.1:4173")
          .pathname;
        expect(assetRequest.pathSource?.strategy).toBe(
          "first-html-script-or-stylesheet-reference"
        );
      }
    );

    await test.step(
      "And the asset response is successful with the correct content type",
      async () => {
        const response = await page.request.get(referencedAssetPath);
        const contentType = response.headers()["content-type"] ?? "";

        expect(response.status()).toBe(assetRequest.expected.status);
        expect(contentType).toMatch(
          referencedAssetPath.endsWith(".css")
            ? /text\/css/
            : /(?:application|text)\/javascript/
        );
      }
    );
  }
);
