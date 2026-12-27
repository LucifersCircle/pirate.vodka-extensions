/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Inkdex */

import {
  ContentRating,
  URL,
  type FeaturedCarouselItem,
  type MangaInfo,
  type Tag,
} from "@paperback/types";

import {
  getChapterTitleMode,
  getContentRatings,
  getDataSaver,
  getShowEdition,
  getShowSource,
} from "./forms";
import {
  API_URL,
  DOMAIN,
  LANGUAGE_ALIASES,
  SORT_NUMBER_SOURCES,
  STATUSES,
  type ChapterContext,
  type ChapterListDto,
  type GenreDto,
  type ParsedChapter,
  type ParsedSeriesList,
  type RatingDto,
  type ReaderDto,
  type SeriesDto,
  type SeriesListDto,
  type SourceDto,
  type TagDto,
} from "./models";

export function parseGenres(body: string): GenreDto[] {
  const genres = JSON.parse(body) as GenreDto[];
  return genres.sort((a, b) => a.genre_name.localeCompare(b.genre_name));
}

export function parseTags(body: string): TagDto[] {
  return JSON.parse(body) as TagDto[];
}

export function parseSources(body: string): SourceDto[] {
  const { sources } = JSON.parse(body) as { sources?: SourceDto[] };
  if (!sources) throw new Error("No sources found in the source list");

  return sources.sort((a, b) => a.title.localeCompare(b.title));
}

export function parseSeriesList(body: string, sources: SourceDto[]): ParsedSeriesList {
  const { content, last } = JSON.parse(body) as SeriesListDto;
  if (!content) throw new Error("No titles found in the search response");

  // The API can't exclude erotica when pornography is allowed together with a lower rating
  const hideErotica = !getContentRatings().includes("erotica");
  const items = content
    .filter((series) => series.cover_image_id)
    .filter(
      (series) =>
        !hideErotica || series.age_rating !== "EighteenPlus" || series.is_pornographic !== false,
    )
    .map((series) => {
      const title = series.title?.trim();
      if (!series.series_id || !title) throw new Error("Title without an ID or name in the list");

      const source = sources.find(({ source_id }) => source_id === series.source_id);
      const latest = series.latest_chapters?.[0];

      return {
        mangaId: series.series_id,
        title: getShowSource() && source ? `${title} [${source.title}]` : title,
        imageUrl: parseImageUrl(series.cover_image_id),
        contentRating: parseContentRating(series),
        chapterCount:
          typeof series.current_books === "number" ? `${series.current_books} Chapters` : undefined,
        startYear: series.start_year ? String(series.start_year) : undefined,
        latestChapter: latest && {
          chapterId: latest.book_id,
          subtitle: [
            latest.volume_no && `Vol. ${latest.volume_no}`,
            latest.chapter_no && `Ch. ${latest.chapter_no}`,
          ]
            .filter(Boolean)
            .join(" "),
          publishDate: parseDate(latest.available_at ?? latest.created_at),
        },
      };
    });

  return { items, hasNextPage: last === false };
}

// The parts of the details that the Popular section shows
export function parseFeaturedDetails(
  body: string,
): Pick<FeaturedCarouselItem, "supertitle" | "summary" | "infoItems"> {
  const series = JSON.parse(body) as SeriesDto;
  const rating = series.average_rating ?? series.bayesian_rating;
  const views = series.total_views;

  const infoItems = [];
  if (typeof rating === "number") {
    infoItems.push({ symbol: "star.fill", text: (rating / 10).toFixed(1) });
  }
  if (typeof views === "number") {
    let text = String(views);
    if (views >= 1e9) text = `${(views / 1e9).toFixed(1)}B`;
    else if (views >= 1e6) text = `${(views / 1e6).toFixed(1)}M`;
    else if (views >= 1e3) text = `${(views / 1e3).toFixed(1)}K`;
    infoItems.push({ symbol: "eye.fill", text: `${text} views` });
  }

  return {
    supertitle: parseStaff(series, /author|story/i),
    summary: series.description?.trim() || undefined,
    infoItems: infoItems.length > 0 ? (infoItems as FeaturedCarouselItem["infoItems"]) : undefined,
  };
}

export function parseMangaDetails(body: string, sources: SourceDto[]): MangaInfo {
  const series = JSON.parse(body) as SeriesDto;

  let primaryTitle = series.title?.trim();
  if (!primaryTitle) throw new Error("No title found in the series details");

  const source = sources.find(({ source_id }) => source_id === series.source_id);
  const edition = series.edition_info?.trim();
  if (getShowEdition() && edition) primaryTitle += ` (${edition})`;
  if (getShowSource() && source) primaryTitle += ` [${source.title}]`;

  const secondaryTitles = (series.series_alternate_titles ?? [])
    .map(({ title }) => title.trim())
    .filter(Boolean);
  const rating = series.average_rating ?? series.bayesian_rating;
  const uploadStatus = parseStatus(series.upload_status);

  const genres = (series.genres ?? []).map(({ genre_name }) => parseTag("genre", genre_name));
  if (series.format) genres.unshift(parseTag("format", series.format));
  const tags = (series.tags ?? []).map(({ tag_name }) => parseTag("tag", tag_name));

  return {
    primaryTitle,
    secondaryTitles,
    thumbnailUrl: parseImageUrl(series.series_covers?.[0]?.image_id),
    synopsis: [
      series.description?.trim(),
      source && `Source: ${source.title} (${DOMAIN}/sources/${source.source_id})`,
      secondaryTitles.length > 0 && `Associated Names:\n${secondaryTitles.join("\n")}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    author: parseStaff(series, /author|story/i),
    artist: parseStaff(series, /art/i),
    status: parseStatus(series.publication_status),
    additionalInfo: uploadStatus ? { "Upload status": uploadStatus } : undefined,
    rating: typeof rating === "number" ? rating / 100 : undefined,
    contentRating: parseContentRating(series) ?? ContentRating.ADULT,
    tagGroups: [
      { id: "genres", title: "Genres", tags: genres },
      { id: "tags", title: "Tags", tags },
    ].filter((group) => group.tags.length > 0),
  };
}

export function parseChapterContext(body: string, sources: SourceDto[]): ChapterContext {
  const series = JSON.parse(body) as SeriesDto;
  const source = sources.find(({ source_id }) => source_id === series.source_id);
  const language = series.translated_language || "und";

  return {
    langCode: LANGUAGE_ALIASES[language.toLowerCase()] ?? language,
    isOfficial: source?.source_type.toLowerCase() === "official",
    usesSortNumber: [series.format, source?.title].some(
      (name) => name && SORT_NUMBER_SOURCES.includes(name),
    ),
  };
}

export function parseChapters(
  body: string,
  { langCode, isOfficial, usesSortNumber }: ChapterContext,
): { chapters: ParsedChapter[]; nextCursor: string | undefined } {
  const { items, next_cursor } = JSON.parse(body) as ChapterListDto;
  if (!items) throw new Error("No chapters found in the chapter list");

  const titleMode = getChapterTitleMode();
  const chapters = items.map((book) => {
    if (!book.book_id) throw new Error("Chapter without an ID in the chapter list");

    // Some volumes and chapters have a name instead of a number
    const volume = Number(book.volume_no || NaN);
    const chapter = Number(book.chapter_no || NaN);
    const isVolume = !Number.isNaN(volume) && Number.isNaN(chapter);

    // The app already shows the numbers, so remove them from the title
    let title = book.title?.trim() ?? "";
    if (book.volume_no) {
      title = title.replace(/^vol(?:ume|\.)?\s*\d+(?:\.\d+)?(?:\s*[.:–—-]\s*|\s+|$)/i, "");
    }
    title = title.replace(
      /^(?:chapter|episode|ch\.?|#)\s*\d+(?:\.\d+)?(?:\s*[.:–—-]\s*|\s+|$)/i,
      "",
    );

    const label = [
      titleMode === "vol_chapter" && book.volume_no && `Vol.${book.volume_no}`,
      titleMode !== "optional" && book.chapter_no && `Ch.${book.chapter_no}`,
    ]
      .filter(Boolean)
      .join(" ");
    const groups = (book.groups ?? [])
      .map((group) => group.title.trim())
      .filter(Boolean)
      .join(", ");

    return {
      chapterId: book.book_id,
      title: [label, title].filter(Boolean).join(" - "),
      chapNum: usesSortNumber && !isVolume ? book.sort_no : chapter || 0,
      volume: volume || 0,
      langCode,
      version: isOfficial ? `${groups || "Official"} ⭐` : groups || undefined,
      publishDate: parseDate(book.created_at),
    };
  });

  return { chapters, nextCursor: next_cursor ?? undefined };
}

export function parseIntegrityToken(body: string): string {
  const { token } = JSON.parse(body) as { token?: string };
  if (!token) throw new Error("No token found in the integrity response");

  return token;
}

export function parseChapterPages(body: string, chapterId: string): string[] {
  const { access_token, cache_url, manifest } = JSON.parse(body) as ReaderDto;
  if (!access_token || !cache_url || !manifest?.pages?.length) {
    throw new Error("No pages found in the chapter response");
  }

  return manifest.pages
    .sort((a, b) => a.page_no - b.page_no)
    .map((page) =>
      new URL(cache_url)
        .addPathComponent(`api/v2/books/page/${chapterId}/${page.page_id}.${page.ext ?? "jxl"}`)
        .setQueryItem("token", access_token)
        .setQueryItem("is_datasaver", String(getDataSaver()))
        .toString(),
    );
}

function parseContentRating(series: RatingDto): ContentRating | undefined {
  if (series.is_pornographic) return ContentRating.ADULT;

  switch (series.age_rating ?? series.content_rating) {
    case "Safe":
      return ContentRating.EVERYONE;
    case "FifteenPlus":
    case "Suggestive":
    case "Erotica":
      return ContentRating.MATURE;
    case "EighteenPlus":
      // Covers both erotica and pornography, which only the flag tells apart
      return series.is_pornographic === false ? ContentRating.MATURE : ContentRating.ADULT;
    case "Pornographic":
      return ContentRating.ADULT;
    default:
      return undefined;
  }
}

function parseImageUrl(imageId: string | null | undefined): string {
  return imageId ? `${API_URL}/image/${imageId}` : "";
}

// Dates without a time zone are in UTC
function parseDate(date: string | null | undefined): Date | undefined {
  if (!date) return undefined;
  return new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(date) ? date : `${date}Z`);
}

function parseStatus(status: string | null | undefined): string | undefined {
  return STATUSES.find(({ id }) => id.toLowerCase() === status?.toLowerCase())?.title;
}

function parseStaff(series: SeriesDto, role: RegExp): string | undefined {
  const names = (series.series_staff ?? [])
    .filter((person) => role.test(person.role))
    .map((person) => person.name.trim());
  return [...new Set(names)].join(", ") || undefined;
}

// Tag IDs can't contain every character that a name can
function parseTag(type: string, name: string): Tag {
  const id = encodeURIComponent(name).replace(/[!'*~]/g, "-");
  return { id: `${type}:${id}`, title: name };
}
