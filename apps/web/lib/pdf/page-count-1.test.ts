// The PDF's page count equals the real PDF's, births 1–10 of the 29 (see page-count-cases.ts).
import { beforeAll, describe } from "vitest";
import { birthTests } from "./page-count-cases";
import { serveFonts } from "./test-env";

beforeAll(() => {
  serveFonts();
});

describe("the page count equals the real PDF's page count", () => {
  birthTests(0, 10);
});
