import { type TestLogger } from "@paperback/types";

import { MangaSushi } from "../MangaSushi/main.js";
import sourceInfo from "../MangaSushi/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("MangaSushi tests", logger);
  registerDefaultTests(suite, MangaSushi, sourceInfo);

  await suite.run();
}
