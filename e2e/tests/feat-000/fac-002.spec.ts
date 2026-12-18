import { expect, test } from "@playwright/test";
import { findRequest, requestsForScenario } from "../../support/foundationSeed";

const scenarioName =
  "Health checks are equivalent and missing assets do not fall back to HTML";

test(
  scenarioName,
  { tag: ["@FEAT-000", "@FAC-002"] },
  async ({ page }) => {
    const requests = requestsForScenario(scenarioName);
    const apiHealthRequest = findRequest(requests, "req-feat-000-api-health");
    const healthzRequest = findRequest(requests, "req-feat-000-healthz");
    const missingAssetRequest = findRequest(
      requests,
      "req-feat-000-missing-asset"
    );
    let apiHealthJson: unknown;
    let healthzJson: unknown;
    let missingAssetStatus = 0;
    let missingAssetContentType = "";

    await test.step(
      "Given the ExpenseFlow preview service is running",
      async () => {
        const response = await page.request.get(apiHealthRequest.path!);

        expect(response.status()).toBe(apiHealthRequest.expected.status);
      }
    );

    await test.step(
      "When the public health paths are requested over HTTP",
      async () => {
        const apiHealthResponse = await page.request.get(apiHealthRequest.path!);
        const healthzResponse = await page.request.get(healthzRequest.path!);

        expect(apiHealthResponse.status()).toBe(
          apiHealthRequest.expected.status
        );
        expect(healthzResponse.status()).toBe(healthzRequest.expected.status);
        apiHealthJson = await apiHealthResponse.json();
        healthzJson = await healthzResponse.json();
      }
    );

    await test.step(
      "Then both health responses are successful with the same minimal status JSON",
      async () => {
        expect(apiHealthJson).toEqual(apiHealthRequest.expected.json);
        expect(healthzJson).toEqual(healthzRequest.expected.json);
        expect(healthzJson).toEqual(apiHealthJson);
      }
    );

    await test.step(
      "When a missing packaged asset is requested over HTTP",
      async () => {
        const response = await page.request.get(missingAssetRequest.path!);

        missingAssetStatus = response.status();
        missingAssetContentType = response.headers()["content-type"] ?? "";
      }
    );

    await test.step(
      "Then the missing asset response is not found instead of application HTML",
      async () => {
        expect(missingAssetStatus).toBe(missingAssetRequest.expected.status);
        expect(missingAssetContentType).not.toContain(
          missingAssetRequest.expected.contentTypeDoesNotInclude
        );
      }
    );
  }
);
