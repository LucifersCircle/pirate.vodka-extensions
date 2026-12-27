/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import { ContentRating, type MangaInfo, type Tag } from "@paperback/types";
import * as cheerio from "cheerio";

import {
  DOMAIN,
  TYPE_OPTIONS,
  type ChaptersResponse,
  type CollectionResponse,
  type CollectionsResponse,
  type Genre,
  type ParsedChapterList,
  type ParsedHomepage,
  type ParsedTitle,
  type ParsedTitleList,
  type Post,
  type PostResponse,
  type PostsResponse,
} from "./models";

// The featured and popular today lists are only available on the homepage
export function parseHomepage(body: string): ParsedHomepage {
  const $ = cheerio.load(body);

  // Not every link has a cover, so the titles are read from the page data instead
  const titles = new Map(
    Array.from(
      body.matchAll(
        /\{id:(\d+),slug:"([^"]+)",postTitle:("(?:[^"\\]|\\.)+")[^{}]*?featuredImage:"([^"]+)"/g,
      ),
      ([, id = "", slug = "", title = "", imageUrl = ""]) => [
        slug,
        {
          mangaId: createMangaId(id, slug),
          title: JSON.parse(title) as string,
          imageUrl: parseImageUrl(imageUrl),
        },
      ],
    ),
  );

  const parseLinks = (selector: string): ParsedTitle[] =>
    $(`${selector} a[href^="/series/"]`)
      .toArray()
      .map((element) => {
        const slug = decodeURIComponent($(element).attr("href")?.split("/")[2] ?? "");
        const title = titles.get(slug);
        if (!title) throw new Error(`No data found for the title ${slug} on the homepage`);

        return title;
      });

  const featured = parseLinks("section.main-banner-slider");
  const popularToday = parseLinks('section:has(h2:contains("Popular Today"))');
  if (featured.length === 0 && popularToday.length === 0) {
    throw new Error("No titles found on the homepage");
  }

  return { featured, popularToday };
}

export function parseTitleList(body: string): ParsedTitleList {
  const { posts, totalCount } = JSON.parse(body) as PostsResponse;

  return { items: posts.filter((post) => !post.isNovel).map(parsePost), totalCount };
}

export function parseCollections(body: string): Tag[] {
  const { collections } = JSON.parse(body) as CollectionsResponse;

  return collections.map(({ slug, title }) => ({ id: slug, title: title.trim() }));
}

export function parseCollection(body: string): ParsedTitle[] {
  const { collection } = JSON.parse(body) as CollectionResponse;

  return collection.works.map(({ post }) => parsePost(post));
}

export function parseGenres(body: string): Tag[] {
  return (JSON.parse(body) as Genre[]).filter(({ name }) => name !== "hidden").map(parseGenre);
}

export function parseMangaDetails(body: string): MangaInfo {
  const { post } = JSON.parse(body) as PostResponse;
  if (!post.postTitle) throw new Error("No title found in the details");

  const alternativeTitles = post.alternativeTitles?.trim() ?? "";
  const synopsis = (post.postContent ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|pre|div)>/gi, "$&\n\n");

  return {
    primaryTitle: post.postTitle,
    // The separator differs per title, and commas can also be part of a title
    secondaryTitles: alternativeTitles
      .split(/ [/•] |\n/.test(alternativeTitles) ? / [/•] |\n/ : ",")
      .map((title) => title.trim())
      .filter((title) => title !== ""),
    thumbnailUrl: parseImageUrl(post.featuredImage),
    synopsis: cheerio
      .load(synopsis)("body")
      .text()
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    contentRating: parseContentRating(post) ?? ContentRating.EVERYONE,
    status: post.seriesStatus,
    author: post.author || undefined,
    artist: post.artist || undefined,
    tagGroups: [{ id: "genres", title: "Genres", tags: post.genres.map(parseGenre) }],
    additionalInfo: { slug: post.slug },
    shareUrl: `${DOMAIN}/series/${post.slug}`,
  };
}

export function parseChapters(body: string): ParsedChapterList {
  const { post, totalChapterCount } = JSON.parse(body) as ChaptersResponse;

  return {
    chapters: post.chapters
      .filter((chapter) => !chapter.isLocked)
      .map((chapter) => ({
        chapterId: chapter.slug,
        chapNum: chapter.number,
        volume: 0,
        langCode: "en",
        // Some titles repeat the chapter number, which the app already shows
        title: chapter.title
          ?.replace(/^\s*(?:chapter|ch\.?)\s*\d+(?:\.\d+)?\s*[:–—-]?/i, "")
          .trim(),
        publishDate: new Date(chapter.createdAt),
      })),
    totalCount: totalChapterCount,
  };
}

export function parseChapterPages(body: string): string[] {
  const $ = cheerio.load(body);

  const pages = $(".comic-images-wrapper img")
    .toArray()
    .map((element) => {
      const url = $(element).attr("src");
      if (!url) throw new Error("Page without an image on the chapter page");

      return url;
    });
  if (pages.length === 0) throw new Error("No pages found on the chapter page");

  return pages;
}

function parsePost(post: Post): ParsedTitle {
  const chapterCount = post._count?.chapters;
  const latestChapter = post.chapters?.[0]?.number;

  let subtitle = TYPE_OPTIONS.find((type) => type.id === post.seriesType)?.title;
  if (chapterCount !== undefined) subtitle = `${chapterCount} Chapters`;
  else if (latestChapter !== undefined) subtitle = `Ch. ${latestChapter}`;

  return {
    mangaId: createMangaId(post.id, post.slug),
    title: post.postTitle,
    subtitle,
    imageUrl: parseImageUrl(post.featuredImage),
    contentRating: parseContentRating(post),
  };
}

// Users have saved IDs in this format, so the encoding of the slug must not change
function createMangaId(id: number | string, slug: string): string {
  const encodedSlug = slug.replace(
    /[^A-Za-z0-9_-]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `${id}:${encodedSlug}`;
}

function parseGenre({ id, name }: Genre): Tag {
  return { id: id.toString(), title: name.trim() };
}

// Only the details have a rating, and not for every title
function parseContentRating(post: {
  contentRating?: string | null;
  genres: Genre[];
}): ContentRating | undefined {
  switch (post.contentRating) {
    case "erotica":
    case "pornographic":
      return ContentRating.ADULT;
    case "suggestive":
      return ContentRating.MATURE;
  }
  if (post.genres.some(({ name }) => name === "Mature")) return ContentRating.MATURE;

  return post.contentRating === "safe" ? ContentRating.EVERYONE : undefined;
}

// Older covers have spaces in their file name
function parseImageUrl(url: string | null): string {
  return url?.replaceAll(" ", "%20") ?? "";
}
