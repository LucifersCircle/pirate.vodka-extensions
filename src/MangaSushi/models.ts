/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import type { Chapter, SearchResultItem, SortingOption, Tag } from "@paperback/types";

export const DOMAIN = "https://mangasushi.org";

// Search results are always split into pages of this size
export const PAGE_SIZE = 12;

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "", label: "Relevance" },
  { id: "latest", label: "Latest" },
  { id: "alphabet", label: "A-Z" },
  { id: "rating", label: "Rating" },
  { id: "trending", label: "Trending" },
  { id: "views", label: "Most Views" },
  { id: "new-manga", label: "New" },
];

export const GENRE_CONDITIONS: Tag[] = [
  { id: "", title: "OR (having one of selected genres)" },
  { id: "1", title: "AND (having all selected genres)" },
];

export const ADULT_CONTENT_OPTIONS: Tag[] = [
  { id: "", title: "All" },
  { id: "0", title: "None adult content" },
  { id: "1", title: "Only adult content" },
];

export const STATUSES: Tag[] = [
  { id: "on-going", title: "OnGoing" },
  { id: "end", title: "Completed" },
  { id: "canceled", title: "Canceled" },
  { id: "on-hold", title: "On Hold" },
  { id: "upcoming", title: "Upcoming" },
];

export type SearchMetadata = {
  genres?: string[];
  condition?: string;
  author?: string;
  artist?: string;
  release?: string;
  adult?: string;
  statuses?: string[];
};

export type PageMetadata = {
  page: number;
};

export type ParsedTitle = Omit<SearchResultItem, "metadata">;

export type ParsedSearchResults = {
  items: ParsedTitle[];
  total: number;
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;
