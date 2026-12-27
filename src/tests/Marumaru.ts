import { type TestLogger } from "@paperback/types";

import { Marumaru } from "../Marumaru/main.js";
import sourceInfo from "../Marumaru/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("Marumaru tests", logger);
  registerDefaultTests(suite, Marumaru, sourceInfo);

  await suite.run();
}
