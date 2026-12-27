/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import { ContentRating, type MangaInfo, type Tag } from "@paperback/types";
import * as cheerio from "cheerio";

import type { ParsedChapter, ParsedSearchResults, ParsedTitle } from "./models";

export function parsePopular(body: string): ParsedTitle[] {
  const $ = cheerio.load(body);

  const items = $(".slider__item")
    .toArray()
    .map((element) => parseTitle($, element));
  if (items.length === 0) throw new Error("No popular titles found on the home page");

  return items;
}

export function parseSearchResults(body: string): ParsedSearchResults {
  const $ = cheerio.load(body);

  if ($(".no-results").length > 0) return { items: [], total: 0 };

  const total = Number(
    $("h1.h4")
      .text()
      .match(/(\d+) results? for/)?.[1],
  );
  if (!total) throw new Error("No result count found on the search page");

  // The website ignores selected genres that have no titles, and shows other titles instead
  const selectedGenres = $('input[name="genre[]"]:checked')
    .toArray()
    .map((element) => $(element).attr("value"));
  const matchAll = $('select[name="op"]').val() === "1";
  const hasMatches = $(".c-tabs-item__content")
    .toArray()
    .some((element) => {
      const genres = parseGenreLinks($, $(".mg_genres a", element)).map((genre) => genre.id);
      return matchAll
        ? selectedGenres.every((genre) => genres.includes(genre ?? ""))
        : selectedGenres.some((genre) => genres.includes(genre ?? ""));
    });
  if (selectedGenres.length > 0 && !hasMatches) return { items: [], total: 0 };

  // Announcements are listed as titles, but don't have a latest chapter
  const items = $(".c-tabs-item__content:has(.latest-chap)")
    .toArray()
    .map((element) => ({
      ...parseTitle($, element),
      contentRating: parseContentRating(parseGenreLinks($, $(".mg_genres a", element))),
    }));

  return { items, total };
}

function parseTitle(
  $: cheerio.CheerioAPI,
  element: Parameters<cheerio.CheerioAPI>[0],
): ParsedTitle {
  const link = $(".post-title a", element);
  const mangaId = link.attr("href")?.match(/\/manga\/([^/]+)/)?.[1];
  const title = link.text().trim();
  if (!mangaId || !title) throw new Error("Title without an ID or name in the list");

  return {
    mangaId,
    title,
    subtitle: $(".chapter a", element).first().text().trim(),
    imageUrl: $("img", element).attr("data-src") ?? "",
  };
}

export function parseGenres(body: string): Tag[] {
  const $ = cheerio.load(body);

  const genres = $('input[name="genre[]"]')
    .toArray()
    .map((element) => ({
      id: $(element).attr("value") ?? "",
      title: $(element).next("label").text().trim(),
    }));
  if (genres.length === 0) throw new Error("No genres found on the search page");

  return genres;
}

function parseGenreLinks($: cheerio.CheerioAPI, links: ReturnType<cheerio.CheerioAPI>): Tag[] {
  return links.toArray().map((element) => {
    const title = $(element).text().trim();
    const id = $(element)
      .attr("href")
      ?.match(/\/manga-genre\/([^/]+)/)?.[1];
    if (!id) throw new Error(`No ID found for the genre ${title}`);

    return { id, title };
  });
}

function parseContentRating(genres: Tag[]): ContentRating | undefined {
  const ids = genres.map((genre) => genre.id);
  if (ids.length === 0) return undefined;
  if (ids.includes("adult") || ids.includes("smut")) return ContentRating.ADULT;
  if (ids.includes("mature") || ids.includes("ecchi")) return ContentRating.MATURE;
  return ContentRating.EVERYONE;
}

export function parseMangaDetails(body: string): MangaInfo {
  const $ = cheerio.load(body);

  const primaryTitle = $(".post-title h1").text().trim();
  if (!primaryTitle) throw new Error("No title found on the details page");

  const fields = Object.fromEntries(
    $(".post-content_item")
      .toArray()
      .map((element) => [
        $(".summary-heading", element).text().trim(),
        $(".summary-content", element).text().trim(),
      ]),
  );
  const genres = parseGenreLinks($, $(".genres-content a"));
  const score = Number($('[property="ratingValue"]').text());
  const votes = Number($('[property="ratingCount"]').text());

  // Keep the line breaks, which are lost when only the text is read
  $(".summary__content br").replaceWith("\n");
  $(".summary__content p").append("\n");

  return {
    primaryTitle,
    // Not split, because the titles are separated by commas but can also contain them
    secondaryTitles: fields["Alternative"] ? [fields["Alternative"]] : [],
    thumbnailUrl: $(".summary_image img").attr("data-src") ?? "",
    synopsis: $(".summary__content").text().trim(),
    contentRating: parseContentRating(genres) ?? ContentRating.EVERYONE,
    author: fields["Author(s)"]?.replace(/,\s*/g, ", "),
    artist: fields["Artist(s)"]?.replace(/,\s*/g, ", "),
    status: fields["Status"],
    rating: votes ? score / 5 : undefined,
    shareUrl: $(".summary_image a").attr("href"),
    tagGroups: [{ id: "genres", title: "Genres", tags: genres }],
    additionalInfo: {
      ...(fields["Type"] && { Type: fields["Type"] }),
      ...(fields["Release"] && { Released: fields["Release"] }),
      ...(votes && { Score: `★ ${score}/5 (${votes} ${votes === 1 ? "vote" : "votes"})` }),
    },
  };
}

export function parseChapters(body: string): ParsedChapter[] {
  const $ = cheerio.load(body);

  if ($(".listing-chapters_wrap").length === 0) throw new Error("No chapter list found");

  const elements = $("li.wp-manga-chapter").toArray();
  return elements.map((element, index) => {
    const link = $("a", element).first();
    const chapterId = link.attr("href")?.match(/\/manga\/[^/]+\/([^/]+)/)?.[1];
    const label = link.text().trim();
    if (!chapterId || !label) throw new Error("Chapter without an ID or name in the chapter list");

    // Such as "Chapter 12.5" and "Chapter 45 - END"
    const [, number, title] = label.match(/^chapter\s*(\d+(?:\.\d+)?)[\s:–-]*(.*)$/i) ?? [];

    return {
      chapterId,
      title: number ? title : label,
      chapNum: Number(number ?? 0),
      volume: 0,
      langCode: "en",
      publishDate: parseDate($(".chapter-release-date", element).text().trim()),
      sortingIndex: elements.length - index,
    };
  });
}

// New chapters have a relative date, such as "2 days ago", and others an absolute one
function parseDate(text: string): Date | undefined {
  const [, amount, unit] = text.match(/^(\d+) (sec|min|hour|day|week|month|year)\w* ago$/) ?? [];
  if (amount && unit) {
    const seconds = {
      sec: 1,
      min: 60,
      hour: 3600,
      day: 86400,
      week: 604800,
      month: 2592000,
      year: 31536000,
    }[unit];
    return new Date(Date.now() - Number(amount) * (seconds ?? 0) * 1000);
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function parseChapterPages(body: string): string[] {
  const $ = cheerio.load(body);

  const pages = $(".reading-content img.wp-manga-chapter-img")
    .toArray()
    .map((element) => {
      const url = $(element).attr("data-src")?.trim();
      if (!url) throw new Error("Page without an image on the chapter page");

      return url;
    });
  if (pages.length === 0) throw new Error("No pages found on the chapter page");

  return pages;
}
