/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import type { Chapter, SearchResultItem } from "@paperback/types";

// The website regularly moves to a new number
export const DOMAIN = "https://marumaru123.com";
export const DOMAIN_API = "https://api.storagewebtoon.store/api/v1/reader/A2";

export type PageMetadata = {
  page: number;
};

export type WorkData = {
  id: number;
  title: string;
  adult: boolean;
  status: string;
  author: string | null;
  // Separated by commas
  genres: string | null;
  coverUrl: string | null;
  thumbUrl: string | null;
  rating: number;
  ratingCount: number;
};

export type WorkListResponse = {
  items?: WorkData[];
  total: number;
  page: number;
  size: number;
};

export type WorkResponse = {
  work?: WorkData;
  synopsis: string | null;
  illustrator: string | null;
};

export type EpisodeListResponse = {
  episodes?: {
    id: number;
    number: number;
    title: string;
    published_at: string;
    ready?: boolean;
  }[];
};

export type EpisodeResponse = {
  item?: { body?: { kind: string; url: string }[] };
};

export type ParsedTitle = Omit<SearchResultItem, "metadata">;

export type ParsedTitleList = {
  items: ParsedTitle[];
  hasNextPage: boolean;
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;
