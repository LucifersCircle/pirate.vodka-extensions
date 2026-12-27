import { ContentRating, type SourceManga, type TestLogger } from "@paperback/types";

import { MangaStash } from "../MangaStash/main.js";
import sourceInfo from "../MangaStash/pbconfig.js";
import { registerDefaultTests, TestSuite } from "./suite.js";

const sourceManga: SourceManga = {
  mangaId: "love",
  mangaInfo: {
    primaryTitle: "Love Plus Alpha",
    secondaryTitles: [],
    thumbnailUrl: "",
    synopsis: "",
    contentRating: ContentRating.EVERYONE,
  },
};

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("MangaStash tests", logger);
  // The pages need a check in the app's browser, which can't run in the tests
  registerDefaultTests(suite, MangaStash, sourceInfo, {
    chapterProviding: { getChapters: [sourceManga], getChapterDetails: false },
  });

  await suite.run();
}
