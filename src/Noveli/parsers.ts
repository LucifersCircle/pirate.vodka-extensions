/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import { ContentRating, type MangaInfo, type Tag } from "@paperback/types";
import * as cheerio from "cheerio";

import {
  DOMAIN,
  type ChapterResponse,
  type ChaptersResponse,
  type NovelData,
  type NovelListResponse,
  type NovelResponse,
  type ParsedChapter,
  type ParsedNovel,
  type ParsedNovelList,
  type RankingsResponse,
  type TagsResponse,
} from "./models";

export function parseNovelList(body: string): ParsedNovelList {
  const { data, pagination } = JSON.parse(body) as NovelListResponse;
  if (!data) throw new Error("No novels found in the list response");

  return {
    items: data.map(parseNovelItem),
    hasNextPage: pagination.page * pagination.limit < pagination.total,
  };
}

export function parseRankings(body: string): Record<string, ParsedNovel[]> {
  const { rankings } = JSON.parse(body) as RankingsResponse;
  if (!rankings) throw new Error("No rankings found in the rankings response");

  return Object.fromEntries(
    Object.entries(rankings).map(([id, novels]) => [id, novels.map(parseNovelItem)]),
  );
}

function parseNovelItem(novel: NovelData): ParsedNovel {
  if (!novel.id || !novel.title) throw new Error("Novel without an ID or title in the list");

  return {
    mangaId: String(novel.id),
    title: novel.title.trim(),
    subtitle: novel.author,
    imageUrl: parseCoverUrl(novel.cover_image),
    contentRating: parseContentRating(novel),
  };
}

export function parseTags(body: string): Tag[] {
  const { tags } = JSON.parse(body) as TagsResponse;
  if (!tags) throw new Error("No tags found in the tags response");

  return tags.map(parseTag);
}

// The app doesn't accept spaces, quotes, or Unicode in tag IDs
function parseTag(title: string): Tag {
  const id = encodeURIComponent(title).replace(
    /[!'*~]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return { id, title };
}

// Some covers are full URLs, while the app needs all of them to be
function parseCoverUrl(cover: string | undefined): string {
  if (!cover) return "";

  return cover.startsWith("/") ? `${DOMAIN}${cover}` : cover;
}

// The website only labels its content through genres and tags, such as "Fantasy Smut Adult"
function parseContentRating(novel: NovelData): ContentRating | undefined {
  const labels = [...(novel.genres ?? []), ...(novel.tags ?? [])];
  if (labels.some((label) => /\b(adult|smut|erotica|explicit|r-18)\b/i.test(label))) {
    return ContentRating.ADULT;
  }

  return labels.some((label) => /^(mature|ecchi)$/i.test(label)) ? ContentRating.MATURE : undefined;
}

export function parseMangaDetails(body: string): MangaInfo {
  const { data: novel } = JSON.parse(body) as NovelResponse;
  if (!novel?.title) throw new Error("No title found in the novel response");

  const $ = cheerio.load(novel.description ?? "");
  $("script, style").remove();
  $("br").replaceWith("\n");
  $("p").append("\n\n");

  const genres = novel.genres ?? [];
  const tags = (novel.tags ?? []).filter((tag) => !genres.includes(tag));

  const additionalInfo: Record<string, string> = {};
  if (novel.type) additionalInfo["Type"] = novel.type;
  if (novel.original_language) additionalInfo["Original language"] = novel.original_language;

  return {
    primaryTitle: novel.title.trim(),
    secondaryTitles: (novel.associated_names ?? []).filter((name) => name !== novel.title),
    thumbnailUrl: parseCoverUrl(novel.cover_image),
    synopsis: $.root().text().trim(),
    contentRating: parseContentRating(novel) ?? ContentRating.MATURE,
    contentType: "novel",
    author: novel.author,
    status: novel.status,
    rating: novel.rating ? novel.rating / 5 : undefined,
    tagGroups: [
      { id: "genres", title: "Genres", tags: genres.map(parseTag) },
      { id: "tags", title: "Tags", tags: tags.map(parseTag) },
    ],
    additionalInfo,
    shareUrl: `${DOMAIN}/novel/${novel.slug}`,
  };
}

export function parseChapters(body: string): ParsedChapter[] {
  const { chapters } = JSON.parse(body) as ChaptersResponse;
  if (!chapters) throw new Error("No chapters found in the chapters response");

  return chapters.map((chapter, index) => {
    if (!chapter.id || typeof chapter.chapter_number !== "number") {
      throw new Error("Chapter without an ID or number in the chapters response");
    }

    const title = chapter.title.trim();
    return {
      chapterId: String(chapter.id),
      chapNum: chapter.chapter_number,
      volume: 0,
      title: Number(title.replace(/^chapter /i, "")) === chapter.chapter_number ? undefined : title,
      langCode: "en",
      sortingIndex: index,
    };
  });
}

export function parseChapterHtml(body: string): string {
  const { chapter } = JSON.parse(body) as ChapterResponse;
  if (!chapter?.paragraphs?.length) throw new Error("No text found in the chapter response");

  const paragraphs = chapter.paragraphs.map(({ text, isHoneypot }) => {
    const content = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\r?\n/g, "<br />");

    // The website hides these paragraphs from readers as well
    return isHoneypot ? `<p style="display:none">${content}</p>` : `<p>${content}</p>`;
  });

  return `<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" lang="en"><head><meta charset="utf-8" /><title></title></head><body>${paragraphs.join("\n")}</body></html>`;
}
