/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import { ContentRating, type MangaInfo } from "@paperback/types";
import * as cheerio from "cheerio";

import { DOMAIN, type ParsedChapter, type ParsedTitle, type ParsedTitleList } from "./models";

export function parseHome(body: string): { popular: ParsedTitle[]; latest: ParsedTitle[] } {
  const $ = cheerio.load(body);

  const popular = parseTitles($, ".home-popular a.series-card");
  const latest = parseTitles($, ".latest-updates > .update-row");
  if (popular.length === 0) throw new Error("No popular titles found on the home page");
  if (latest.length === 0) throw new Error("No latest updates found on the home page");

  return { popular, latest };
}

// The browse and search pages use different rows, but share the same pagination
export function parseTitleList(body: string): ParsedTitleList {
  const $ = cheerio.load(body);

  if ($(".browse-results, .search-page").length === 0) {
    throw new Error("No title list found on the page");
  }

  return {
    items: parseTitles($, ".series-grid > a.series-card, .search-results > a.search-result-row"),
    hasNextPage: $(".pagination .page-next").length > 0,
  };
}

function parseTitles($: cheerio.CheerioAPI, selector: string): ParsedTitle[] {
  return $(selector)
    .toArray()
    .map((element) => {
      const link = $(element).is("a") ? $(element) : $("a.update-title", element);
      const mangaId = link.attr("href")?.match(/^\/([^/]+)\/$/)?.[1];
      const title = $("h3, a.update-title", element).text().trim();
      if (!mangaId || !title) throw new Error("Title without an ID or name in the list");

      return {
        mangaId,
        title,
        imageUrl: parseCover($("img", element)),
        contentRating: parseContentRating($, $(".badge", element)),
      };
    });
}

// The website doesn't update the thumbnail when a cover changes, so some still show a chapter page
function parseCover(image: ReturnType<cheerio.CheerioAPI>): string {
  return image.attr("src")?.replace("/covers/thumbnails/", "/covers/") ?? "";
}

// Only the search and details pages show the rating, as a badge next to the status
function parseContentRating(
  $: cheerio.CheerioAPI,
  badges: ReturnType<cheerio.CheerioAPI>,
): ContentRating | undefined {
  const labels = badges.toArray().map((badge) => $(badge).text().trim());

  if (labels.includes("Mature") || labels.includes("Suggestive")) return ContentRating.MATURE;
  if (labels.includes("Safe")) return ContentRating.EVERYONE;
  return undefined;
}

export function parseMangaDetails(body: string): MangaInfo {
  const $ = cheerio.load(body);

  const primaryTitle = $(".series-header h1").text().trim();
  if (!primaryTitle) throw new Error("No title found on the details page");

  const romajiTitle = $(".series-title-romaji").text().trim();
  const badges = $(".series-badges .badge");

  return {
    primaryTitle,
    secondaryTitles: romajiTitle ? [romajiTitle] : [],
    thumbnailUrl: parseCover($(".series-cover img")),
    synopsis: $(".series-description").text().trim(),
    contentRating: parseContentRating($, badges) ?? ContentRating.EVERYONE,
    status: badges.first().text().trim() || undefined,
    author:
      $(".series-author")
        .text()
        .trim()
        .replace(/^by\s+/, "") || undefined,
    rating: Number.parseFloat($(".rating-average").text()) / 5 || undefined,
    tagGroups: $(".series-tags .tag-group")
      .toArray()
      .map((group) => {
        const title = $(".tag-category", group).text().trim().replace(/:$/, "");

        return {
          id: title.toLowerCase(),
          title,
          tags: $("a.tag-chip", group)
            .toArray()
            .map((element) => {
              const tagTitle = $(element).text().trim();
              const id = $(element)
                .attr("href")
                ?.match(/([^/=]+)\/?$/)?.[1];
              if (!id) throw new Error(`No ID found for the tag ${tagTitle}`);

              return { id, title: tagTitle };
            }),
        };
      }),
  };
}

export function parseChapters(body: string): ParsedChapter[] {
  const $ = cheerio.load(body);

  const chapters = $("#chapter-list > a.chapter-row")
    .toArray()
    .map((element, sortingIndex) => {
      const chapterId = $(element).attr("href")?.replace(/^\//, "");
      const chapNum = Number($(element).attr("data-num") ?? NaN);
      if (!chapterId || Number.isNaN(chapNum)) {
        throw new Error("Chapter without an ID or number on the details page");
      }

      return {
        chapterId,
        chapNum,
        volume: 0,
        langCode: "en",
        title: $(".chapter-title", element).text().trim() || undefined,
        sortingIndex,
      };
    });
  if (chapters.length === 0) throw new Error("No chapters found on the details page");

  return chapters;
}

export function parseChapterPages(body: string): string[] {
  const $ = cheerio.load(body);

  const pages = $("#reader-pages .reader-page-inner > img")
    .toArray()
    .map((element) => {
      const path = $(element).attr("data-src") ?? $(element).attr("src");
      if (!path) throw new Error("Page without an image on the chapter page");

      return path.startsWith("/") ? `${DOMAIN}${path}` : path;
    });
  if (pages.length === 0) throw new Error("No pages found on the chapter page");

  return pages;
}
