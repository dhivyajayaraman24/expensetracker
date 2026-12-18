import fs from "node:fs";
import path from "node:path";

export type SeedRequest = {
  id: string;
  method: "GET";
  path?: string;
  pathSource?: {
    fromRequestId: string;
    strategy: string;
  };
  expected: {
    status?: number;
    contentTypeIncludes?: string;
    contentTypeDoesNotInclude?: string;
    bodyIncludes?: string;
    json?: Record<string, unknown>;
    sameJsonAsRequestId?: string;
    contentTypeMatchesReferencedAsset?: boolean;
  };
};

type SeedScenario = {
  name: string;
  requestIds: string[];
};

type FoundationSeed = {
  requests: SeedRequest[];
  scenarios: SeedScenario[];
};

const seedPath = path.resolve(
  __dirname,
  "../fixtures/feat-000-foundation.seed.json"
);

export function requestsForScenario(scenarioName: string): SeedRequest[] {
  const seed = JSON.parse(fs.readFileSync(seedPath, "utf-8")) as FoundationSeed;
  const scenario = seed.scenarios.find((item) => item.name === scenarioName);

  if (!scenario) {
    throw new Error(`No seed scenario found for ${scenarioName}`);
  }

  return scenario.requestIds.map((requestId) => {
    const request = seed.requests.find((item) => item.id === requestId);

    if (!request) {
      throw new Error(`No seed request found for ${requestId}`);
    }

    return request;
  });
}

export function findRequest(
  requests: SeedRequest[],
  requestId: string
): SeedRequest {
  const request = requests.find((item) => item.id === requestId);

  if (!request) {
    throw new Error(`No scenario request found for ${requestId}`);
  }

  return request;
}

