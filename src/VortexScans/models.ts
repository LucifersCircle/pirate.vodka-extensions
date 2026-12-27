/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import type { Chapter, SearchResultItem, SortingOption, Tag } from "@paperback/types";

export const DOMAIN = "https://vortexscans.org";
export const DOMAIN_API = "https://api.vortexscans.org/api";

export const PAGE_SIZE = 48;
// The most chapters the API returns per request
export const CHAPTERS_PAGE_SIZE = 500;

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "lastChapterAddedAt:desc", label: "Latest Chapters" },
  { id: "totalViews:desc", label: "Most Popular" },
  { id: "createdAt:desc", label: "Newest Added" },
  { id: "createdAt:asc", label: "Oldest First" },
  { id: "postTitle:asc", label: "A-Z" },
];

export const STATUS_OPTIONS: Tag[] = [
  { id: "ONGOING", title: "Ongoing" },
  { id: "COMPLETED", title: "Completed" },
  { id: "CANCELLED", title: "Cancelled" },
  { id: "DROPPED", title: "Dropped" },
  { id: "MASS_RELEASED", title: "Mass Released" },
  { id: "COMING_SOON", title: "Coming Soon" },
  { id: "HIATUS", title: "Hiatus" },
];

export const TYPE_OPTIONS: Tag[] = [
  { id: "MANHWA", title: "Manhwa" },
  { id: "MANHUA", title: "Manhua" },
  { id: "MANGA", title: "Manga" },
  { id: "SPANISH", title: "Spanish" },
  { id: "RUSSIAN", title: "Russian" },
];

// The website mixes its genres with many one-off tags, so only these are shown in Discover
export const DISCOVER_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Gender Bender",
  "Gore",
  "Harem",
  "Historical",
  "Horror",
  "Isekai",
  "Josei",
  "Martial Arts",
  "Mature",
  "Mystery",
  "Psychological",
  "Romance",
  "School Life",
  "Sci-Fi",
  "Seinen",
  "Shoujo",
  "Shounen",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
  "Tragedy",
];

export type PageMetadata = {
  page: number;
};

export type SearchMetadata = {
  status?: string;
  type?: string;
  genres?: Record<string, "included" | "excluded">;
  // Lists opened from Discover, which can't be combined with the filters
  tag?: string;
  collection?: string;
};

export type Genre = {
  id: number;
  name: string;
};

export type Post = {
  id: number;
  slug: string;
  postTitle: string;
  featuredImage: string | null;
  isNovel?: boolean;
  seriesType: string;
  genres: Genre[];
  chapters?: { number: number }[];
  _count?: { chapters: number };
};

export type PostsResponse = {
  posts: Post[];
  totalCount: number;
};

export type CollectionsResponse = {
  collections: { slug: string; title: string }[];
};

export type CollectionResponse = {
  collection: { works: { post: Post }[] };
};

export type PostResponse = {
  post: Post & {
    postContent: string | null;
    alternativeTitles: string | null;
    author: string | null;
    artist: string | null;
    seriesStatus: string;
    contentRating: string | null;
  };
};

export type ChaptersResponse = {
  post: {
    chapters: {
      slug: string;
      number: number;
      title: string | null;
      createdAt: string;
      isLocked: boolean;
    }[];
  };
  totalChapterCount: number;
};

export type ParsedTitle = Omit<SearchResultItem, "metadata">;

export type ParsedTitleList = {
  items: ParsedTitle[];
  totalCount: number;
};

export type ParsedHomepage = {
  featured: ParsedTitle[];
  popularToday: ParsedTitle[];
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;

export type ParsedChapterList = {
  chapters: ParsedChapter[];
  totalCount: number;
};
