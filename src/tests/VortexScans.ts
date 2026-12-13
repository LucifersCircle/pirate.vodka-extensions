/* eslint-disable no-unused-expressions */
/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle; original extension contributors */
import { ContentRating, type TestLogger } from "@paperback/types";
import { expect } from "chai";
import { VortexScans, type VortexScansImplementation } from "../VortexScans/main";
import sourceInfo from "../VortexScans/pbconfig";
import {
  DOMAIN,
  DOMAIN_API,
  type VortexChaptersResponse,
} from "../VortexScans/implementations/shared/models";
import {
  assertMangaAllowed,
  assertReaderAllowed,
  contentSettings,
  serializeSearchCover,
  withContentSettings,
} from "../VortexScans/implementations/shared/content";
import * as cheerio from "cheerio";
import { parseHome } from "../VortexScans/implementations/discover-section/home";
import { TestSuite, registerNativeContracts, rejects, type NativeExtension } from "./suite";
function assertEmptyMonthlyFallback() {
  const cover = "https://storage.vortexscans.org/upload/series/featured/test.png";
  const card = (id: number, slug: string) => ({ id, slug, postTitle: slug, featuredImage: cover });
  const first = card(121, "fixture-first");
  const second = card(245, "fixture-second");
  const ambiguous = card(518, "fixture-ambiguous");
  const wrongCover = card(872, "fixture-wrong-cover");
  const rank = (id: number, slug: string) => ({ id, slug, title: slug, coverImage: cover });
  const page = (monthlyPosts: unknown[]) =>
    `<script>$_TSR.router=($R=>$R[0]=${JSON.stringify({
      combinedSliderPosts: [first, ambiguous, wrongCover],
      latestMangaPosts: [second, card(519, ambiguous.slug)],
      todayPosts: { data: { posts: [first] } },
      monthlyPosts,
      hasPinnedSeriesSection: false,
      latestReleaseFilters: ["latest", "new"],
      perPage: 36,
      transformedTopSeries: [
        rank(1, "fixture-unmatched"),
        { ...rank(2, second.slug), tags: [{ name: "Gore" }] },
        rank(3, ambiguous.slug),
        rank(4, first.slug),
        { ...rank(5, wrongCover.slug), coverImage: cover + "?different" },
      ],
    })})([])</script>`;
  const home = parseHome(page([]));
  expect(home.popular.map((post) => post.id)).to.deep.equal([245, 121]);
  expect(home.latest[0]?.homeRatingNames).to.include("Gore");
  expect(home.featured.map((post) => post.id)).to.deep.equal([121, 518, 872]);
  expect(() => parseHome(page([first]))).to.throw("monthly homepage identity changed");
}

export async function runTests(logger: TestLogger) {
  const source = VortexScans as typeof VortexScans & VortexScansImplementation;
  const suite = new TestSuite("VortexScans native contracts", logger);
  const probe = registerNativeContracts(suite, source as unknown as NativeExtension, sourceInfo, {
    discoverySectionId(sections, probe) {
      assertEmptyMonthlyFallback();
      const home = cheerio.load(
        probe.text(({ request }) => request.url === DOMAIN || request.url === `${DOMAIN}/`),
      );
      const hasPinned = home('section[aria-label="Pinned Series"]').length > 0;
      const pinned = sections.findIndex((section) => section.id === "pinned-series");
      expect(pinned >= 0, "Pinned Series matches the consumed homepage").to.equal(hasPinned);
      if (!hasPinned) return "featured";
      expect(sections[pinned - 1]?.id).to.equal("popular-today");
      expect(sections[pinned].title).to.equal("Pinned Series");
      return "pinned-series";
    },
    query: { title: "The Lord Who Levels Up by Absorbing Powers" },
    chooseResult(items) {
      const item = items.find(
        (entry) => entry.title === "The Lord Who Levels Up by Absorbing Powers",
      );
      if (!item) throw new Error("Missing reported VortexScans reader title");
      return item;
    },
    chooseChapter(chapters) {
      const chapter = chapters.find((entry) => entry.chapNum === 1);
      if (!chapter) throw new Error("Missing reported VortexScans chapter 1");
      return chapter;
    },
    assertInventory({ probe, source, chapters }) {
      const raw = probe.json<VortexChaptersResponse>(
        ({ request }) =>
          request.url.startsWith(`${DOMAIN_API}/chapters?`) &&
          request.url.includes(`postId=${source.mangaId.split(":")[0]}&`),
      );
      const all = raw.post?.chapters;
      expect(all).to.be.an("array").and.not.empty;
      expect(all, "complete server chapter inventory, not the request take limit").to.have.length(
        raw.totalChapterCount,
      );
      const expected = [...all!]
        .filter((chapter) => !chapter.isLocked)
        .sort((a, b) => a.number - b.number || Date.parse(a.createdAt) - Date.parse(b.createdAt));
      expect(
        chapters.map((chapter) => [chapter.chapterId, chapter.chapNum, chapter.sortingIndex]),
      ).to.deep.equal(expected.map((chapter, i) => [chapter.slug, chapter.number, i]));
    },
    assertReader({ probe, chapter, reader }) {
      const slug =
        chapter.sourceManga.mangaInfo.additionalInfo?.slug ??
        chapter.sourceManga.mangaId.split(":")[1];
      const url = `${DOMAIN}/series/${slug}/${chapter.chapterId}`;
      const $ = cheerio.load(probe.text(({ request }) => request.url === url));
      const canonical = $("link[rel=canonical]").attr("href");
      if (canonical) expect(canonical).to.equal(url);
      const images = $("img[data-reader-page-image=true]")
        .toArray()
        .map((node) => ({
          index: Number($(node).attr("data-reader-index")),
          url: $(node).attr("src"),
        }))
        .sort((a, b) => a.index - b.index);
      expect(images, "actual marked native reader manifest").not.empty;
      expect(images.map((image) => image.index)).to.deep.equal(images.map((_, index) => index));
      if (!("pages" in reader)) throw new Error("Expected image reader");
      expect(reader.pages).to.deep.equal(
        images.map((image) =>
          new globalThis.URL(image.url!, url).href.replace(/([^:])\/\/+/g, "$1/"),
        ),
      );
    },
    async prepareForms() {
      await source.getSearchFilters();
    },
    async filter(form) {
      const section = form.getSections().find((entry) => entry.id === "status");
      const row = section?.items.find((item) => item.id === "ONGOING");
      if (!row || !("onSelect" in row)) throw new Error("Missing native status selector");
      await Application.SelectorRegistry.selector<() => Promise<void>>(row.onSelect as string)();
      return { title: "", metadata: form.getSearchQueryMetadata() };
    },
    assertFiltered({ probe }) {
      const capture = probe.find(
        ({ request }) =>
          new globalThis.URL(request.url).searchParams.get("seriesStatus") === "ONGOING",
      );
      expect(new globalThis.URL(capture.request.url).searchParams.get("seriesStatus")).to.equal(
        "ONGOING",
      );
    },
    guardPrerequisites: ["source"],
    async guard({ source: manga, reader }) {
      expect(contentSettings().excludeNSFW).to.equal(true);
      const cover = "https://storage.vortexscans.org/upload/2024/04/07/example title.webp";
      const serialized = serializeSearchCover(cover);
      expect(serialized).to.equal(cover.replace(" ", "%20"));
      expect(decodeURI(serialized)).to.equal(cover);
      expect(serializeSearchCover(serialized)).to.equal(serialized);
      for (const unsupported of [
        cover.replace("storage.vortexscans.org", "other.invalid"),
        cover.replace("/2024/", "/../"),
        cover + "?query=has space",
        cover.replace("example title", "example%2F title"),
      ])
        expect(serializeSearchCover(unsupported)).to.equal(unsupported);
      const cacheKey = "VortexScans.readerTitles";
      const previous = Application.getState(cacheKey);
      const owner = "2147483646:cover-test-owner";
      const otherOwner = "2147483647:cover-test-other";
      const bind = (mangaId: string, imageUrl: string) =>
        withContentSettings(() => Promise.resolve({ mangaId, imageUrl }));
      try {
        for (const [first, second] of [[cover, serialized], [serialized, cover]]) {
          Application.setState({ version: 3, chapters: [], covers: [[first, owner]] }, cacheKey);
          expect(() => assertReaderAllowed(first)).not.to.throw();
          expect(() => assertReaderAllowed(second)).to.throw(/authorization expired/);
          await rejects(() => bind(otherOwner, second), /conflicting reader image identity/);
          expect(() => assertReaderAllowed(second)).to.throw(/authorization expired/);
          await bind(owner, second);
          expect(() => assertReaderAllowed(first)).not.to.throw();
          expect(() => assertReaderAllowed(second)).not.to.throw();
        }
      } finally {
        Application.setState(previous ?? { version: 3, chapters: [], covers: [] }, cacheKey);
      }
      expect(manga).not.to.equal(undefined);
      expect(() =>
        assertMangaAllowed({
          ...manga!,
          mangaInfo: { ...manga!.mangaInfo, contentRating: ContentRating.ADULT },
        }),
      ).to.throw(/hidden/);
      if (reader && "pages" in reader) {
        for (const page of reader.pages) expect(() => assertReaderAllowed(page)).to.throw(/hidden/);
      }
      await rejects(() => source.getSearchResults({ title: "" }, { page: 0 }), /cursor/);
    },
  });
  try {
    await suite.run();
  } finally {
    logger.log("requestCounts", probe.counts());
    probe.unregisterInterceptor();
  }
}
