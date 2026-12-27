/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import type { Chapter, SearchResultItem, SortingOption, Tag } from "@paperback/types";

export const DOMAIN = "https://noveli.to";

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "popular", label: "Popular (All-Time)" },
  { id: "trending", label: "Trending (This Month)" },
  { id: "rating", label: "Top Rated" },
  { id: "newest", label: "Newest Added" },
  { id: "chapters", label: "Most Chapters" },
  { id: "az", label: "A-Z" },
];

export const STATUSES: Tag[] = [
  { id: "all", title: "All Statuses" },
  { id: "Ongoing", title: "Ongoing" },
  { id: "Completed", title: "Completed" },
];

export type SearchMetadata = {
  genres?: string[];
  // Empty for all statuses
  status?: string;
};

export type PageMetadata = {
  page: number;
};

export type NovelData = {
  id: number;
  title: string;
  slug: string;
  author?: string;
  cover_image?: string;
  description?: string;
  // The rankings leave out the tags, and some of them also the genres
  genres?: string[];
  tags?: string[];
  status?: string;
  rating?: number;
  type?: string;
  original_language?: string;
  associated_names?: string[];
};

export type NovelListResponse = {
  data?: NovelData[];
  pagination: { page: number; limit: number; total: number };
};

export type RankingsResponse = {
  rankings?: Record<string, NovelData[]>;
};

export type TagsResponse = {
  tags?: string[];
};

export type NovelResponse = {
  data?: NovelData;
};

export type ChaptersResponse = {
  chapters?: { id: number; chapter_number: number; title: string }[];
};

export type ChapterResponse = {
  chapter?: { paragraphs?: { text: string; isHoneypot?: boolean }[] };
};

export type ParsedNovel = Omit<SearchResultItem, "metadata">;

export type ParsedNovelList = {
  items: ParsedNovel[];
  hasNextPage: boolean;
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;
