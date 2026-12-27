/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import { ContentRating, type MangaInfo } from "@paperback/types";

import type {
  EpisodeListResponse,
  EpisodeResponse,
  ParsedChapter,
  ParsedTitleList,
  WorkListResponse,
  WorkResponse,
} from "./models";

export function parseTitleList(body: string): ParsedTitleList {
  const { items, total, page, size } = JSON.parse(body) as WorkListResponse;
  if (!items) throw new Error("No titles found in the list response");

  return {
    items: items.map((work) => {
      if (!work.id || !work.title) throw new Error("Title without an ID or name in the list");

      return {
        mangaId: String(work.id),
        title: work.title,
        imageUrl: work.thumbUrl || work.coverUrl || "",
        // The website only labels adult titles
        contentRating: work.adult ? ContentRating.ADULT : undefined,
      };
    }),
    hasNextPage: (page + 1) * size < total,
  };
}

export function parseMangaDetails(body: string): MangaInfo {
  const { work, synopsis, illustrator } = JSON.parse(body) as WorkResponse;
  if (!work?.title) throw new Error("No title found in the details response");

  const genres = (work.genres ?? "")
    .split(",")
    .map((genre) => genre.trim())
    .filter(Boolean);

  return {
    primaryTitle: work.title,
    secondaryTitles: [],
    thumbnailUrl: work.thumbUrl || work.coverUrl || "",
    synopsis: synopsis ?? "",
    contentRating: work.adult ? ContentRating.ADULT : ContentRating.MATURE,
    author: work.author ?? undefined,
    artist: illustrator ?? undefined,
    status: work.status,
    rating: work.ratingCount > 0 ? work.rating / 5 : undefined,
    tagGroups: [
      {
        id: "genres",
        title: "Genres",
        tags: genres.map((title) => ({ id: encodeURIComponent(title), title })),
      },
    ],
  };
}

export function parseChapters(body: string): ParsedChapter[] {
  const { episodes } = JSON.parse(body) as EpisodeListResponse;
  if (!episodes) throw new Error("No chapters found in the chapter list response");

  // Chapters that are still being uploaded don't have pages yet
  return episodes
    .filter((episode) => episode.ready !== false)
    .map((episode) => {
      if (!episode.id || typeof episode.number !== "number") {
        throw new Error("Chapter without an ID or number in the chapter list response");
      }

      return {
        chapterId: String(episode.id),
        chapNum: episode.number,
        volume: 0,
        title: episode.title,
        langCode: "ko",
        publishDate: new Date(episode.published_at),
        sortingIndex: episode.number,
      };
    });
}

export function parseChapterPages(body: string): string[] {
  const { item } = JSON.parse(body) as EpisodeResponse;

  const pages = (item?.body ?? []).filter(({ kind }) => kind === "image").map(({ url }) => url);
  if (pages.length === 0) throw new Error("No pages found in the chapter response");

  return pages;
}
