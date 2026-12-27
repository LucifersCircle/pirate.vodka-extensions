import { type TestLogger } from "@paperback/types";

import { ManhwaNex } from "../ManhwaNex/main.js";
import sourceInfo from "../ManhwaNex/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("ManhwaNex tests", logger);
  registerDefaultTests(suite, ManhwaNex, sourceInfo);

  await suite.run();
}
