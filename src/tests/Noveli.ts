import { type TestLogger } from "@paperback/types";

import { Noveli } from "../Noveli/main.js";
import sourceInfo from "../Noveli/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("Noveli tests", logger);
  registerDefaultTests(suite, Noveli, sourceInfo);

  await suite.run();
}
