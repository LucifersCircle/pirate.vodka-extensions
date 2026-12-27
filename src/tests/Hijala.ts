import { type TestLogger } from "@paperback/types";

import { Hijala } from "../Hijala/main.js";
import sourceInfo from "../Hijala/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("Hijala tests", logger);
  registerDefaultTests(suite, Hijala, sourceInfo);

  await suite.run();
}
