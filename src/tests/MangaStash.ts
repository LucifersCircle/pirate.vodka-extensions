import { type TestLogger } from "@paperback/types";

import { MangaStash } from "../MangaStash/main.js";
import sourceInfo from "../MangaStash/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("MangaStash tests", logger);
  registerDefaultTests(suite, MangaStash, sourceInfo);

  await suite.run();
}
