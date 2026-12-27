/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import type { Chapter, ContentRating, SortingOption, Tag } from "@paperback/types";

export const DOMAIN = "https://mangastash.org";

// Contains until when the website serves pages, in seconds since the epoch
export const IMAGE_EXPIRY_COOKIE = "mr_iexp";

export const SORTING_OPTIONS: SortingOption[] = [
  { id: "latest", label: "Latest Update" },
  { id: "popular-month", label: "Popular This Month" },
  { id: "popular-year", label: "Popular This Year" },
  { id: "title", label: "Title A-Z" },
];

// The filters on the browse page, with the IDs used in its URL
export const FILTERS: { id: string; title: string; items: Tag[] }[] = [
  {
    id: "status",
    title: "Status",
    items: [
      { id: "ongoing", title: "Ongoing" },
      { id: "completed", title: "Completed" },
      { id: "hiatus", title: "Hiatus" },
      { id: "cancelled", title: "Cancelled" },
    ],
  },
  {
    id: "genre",
    title: "Genres",
    items: [
      { id: "action", title: "Action" },
      { id: "adventure", title: "Adventure" },
      { id: "comedy", title: "Comedy" },
      { id: "drama", title: "Drama" },
      { id: "fantasy", title: "Fantasy" },
      { id: "horror", title: "Horror" },
      { id: "isekai", title: "Isekai" },
      { id: "mystery", title: "Mystery" },
      { id: "romance", title: "Romance" },
      { id: "school-life", title: "School Life" },
      { id: "sci-fi", title: "Sci-Fi" },
      { id: "slice-of-life", title: "Slice of Life" },
      { id: "sports", title: "Sports" },
      { id: "thriller", title: "Thriller" },
    ],
  },
  {
    id: "theme",
    title: "Themes",
    items: [
      { id: "coming-of-age", title: "Coming of Age" },
      { id: "cooking", title: "Cooking" },
      { id: "first-love", title: "First Love" },
      { id: "military", title: "Military" },
      { id: "politics", title: "Politics" },
      { id: "revenge", title: "Revenge" },
      { id: "superpowers", title: "Superpowers" },
      { id: "survival", title: "Survival" },
    ],
  },
  {
    id: "mood",
    title: "Moods",
    items: [
      { id: "bittersweet", title: "Bittersweet" },
      { id: "chill", title: "Chill" },
      { id: "cozy", title: "Cozy" },
      { id: "dark", title: "Dark" },
      { id: "dramatic", title: "Dramatic" },
      { id: "eerie", title: "Eerie" },
      { id: "emotional", title: "Emotional" },
      { id: "grim", title: "Grim" },
      { id: "heartwarming", title: "Heartwarming" },
      { id: "hopeful", title: "Hopeful" },
      { id: "humorous", title: "Humorous" },
      { id: "intense", title: "Intense" },
      { id: "melancholy", title: "Melancholy" },
      { id: "mysterious", title: "Mysterious" },
      { id: "nostalgic", title: "Nostalgic" },
      { id: "playful", title: "Playful" },
      { id: "relaxing", title: "Relaxing" },
      { id: "serene", title: "Serene" },
      { id: "suspenseful", title: "Suspenseful" },
      { id: "tense", title: "Tense" },
      { id: "triumphant", title: "Triumphant" },
      { id: "uplifting", title: "Uplifting" },
      { id: "whimsical", title: "Whimsical" },
      { id: "wholesome", title: "Wholesome" },
    ],
  },
  {
    id: "format",
    title: "Formats",
    items: [
      { id: "4-koma", title: "4-Koma" },
      { id: "manga", title: "Manga" },
      { id: "manhua", title: "Manhua" },
      { id: "manhwa", title: "Manhwa" },
      { id: "one-shot", title: "One-shot" },
      { id: "webtoon", title: "Webtoon" },
    ],
  },
  {
    id: "demographic",
    title: "Demographic",
    items: [
      { id: "josei", title: "Josei" },
      { id: "seinen", title: "Seinen" },
      { id: "shoujo", title: "Shoujo" },
      { id: "shounen", title: "Shounen" },
    ],
  },
  {
    id: "language",
    title: "Language",
    items: [{ id: "EN", title: "English" }],
  },
  {
    id: "rating",
    title: "Rating",
    items: [
      { id: "safe", title: "Safe" },
      { id: "suggestive", title: "Suggestive" },
      { id: "mature", title: "Mature" },
    ],
  },
];

export type PageMetadata = {
  page: number;
};

// The selected item IDs by filter ID. The rating used to be saved as a single string.
export type SearchMetadata = Record<string, string[] | string>;

export type ParsedTitle = {
  mangaId: string;
  title: string;
  imageUrl: string;
  contentRating: ContentRating | undefined;
};

export type ParsedTitleList = {
  items: ParsedTitle[];
  hasNextPage: boolean;
};

export type ParsedChapter = Omit<Chapter, "sourceManga">;
