import { type TestLogger } from "@paperback/types";

import { VortexScans } from "../VortexScans/main.js";
import sourceInfo from "../VortexScans/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("VortexScans tests", logger);
  registerDefaultTests(suite, VortexScans, sourceInfo);

  await suite.run();
}
