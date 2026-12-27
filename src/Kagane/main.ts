/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Inkdex */

import {
  URL,
  type AdvancedSearchForm,
  type Chapter,
  type ChapterDetails,
  type Cookie,
  type DiscoverSection,
  type DiscoverSectionItem,
  type ExtensionImpl,
  type Form,
  type PagedResults,
  type Request,
  type SearchQuery,
  type SearchResultItem,
  type SortingOption,
  type SourceManga,
} from "@paperback/types";

import {
  getContentLanguages,
  getContentRatings,
  getCustomHiddenTags,
  getDataSaver,
  getExcludedGenres,
  getHiddenTagCategories,
  getSavedExcludedGenres,
  getShowSource,
  getSourceDisplayMode,
  SearchForm,
  SettingsForm,
} from "./forms";
import {
  API_URL,
  CONTENT_RATINGS,
  DISCOVER_SECTION_SORTS,
  DISCOVER_SECTIONS,
  DOMAIN,
  HIDDEN_TAG_CATEGORIES,
  PAGE_SIZE,
  SORTING_OPTIONS,
  SOURCE_DISPLAY_MODES,
  TRENDING_SORTS,
  type GenreDto,
  type PageMetadata,
  type ParsedChapter,
  type ParsedSeriesList,
  type SearchMetadata,
  type SourceDto,
  type TagDto,
} from "./models";
import { cookieStorageInterceptor, mainInterceptor, mainRateLimiter, makeRequest } from "./network";
import {
  parseChapterContext,
  parseChapterPages,
  parseChapters,
  parseFeaturedDetails,
  parseGenres,
  parseIntegrityToken,
  parseMangaDetails,
  parseSeriesList,
  parseSources,
  parseTags,
} from "./parsers";
import type pbconfig from "./pbconfig";

export class KaganeExtension implements ExtensionImpl<typeof pbconfig> {
  async initialise(): Promise<void> {
    cookieStorageInterceptor.registerInterceptor();
    mainInterceptor.registerInterceptor();
    mainRateLimiter.registerInterceptor();
  }

  async cloudflareBypassCompleted(_request: Request, cookies: Cookie[]): Promise<void> {
    const clearance = cookies.find((cookie) => cookie.name === "cf_clearance");
    if (clearance) cookieStorageInterceptor.setCookie(clearance);
  }

  async getSettingsForm(): Promise<Form> {
    return new SettingsForm(await this.getGenres());
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return DISCOVER_SECTIONS;
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    const page = metadata?.page ?? 1;
    const sort = DISCOVER_SECTION_SORTS[section.id];

    switch (section.id) {
      case "trending":
        return {
          items: TRENDING_SORTS.map(({ id, label }) => ({
            type: "genresCarouselItem",
            name: label,
            searchQuery: { title: "", metadata: { sort: id } },
          })),
        };

      case "genres": {
        const genres = await this.getGenres();
        return {
          items: genres
            .filter(({ genre_type }) => !genre_type || genre_type.toLowerCase() === "genre")
            .map((genre) => ({
              type: "genresCarouselItem",
              name: genre.genre_name,
              searchQuery: { title: "", metadata: { genres: { [genre.id]: "included" } } },
            })),
        };
      }

      case "popular": {
        const { items } = await this.searchSeries({ title: "" }, sort, page, 5);
        return {
          items: await Promise.all(
            items.map(async ({ mangaId, title, imageUrl, contentRating }) => {
              const body = await makeRequest({
                url: `${API_URL}/series/${mangaId}`,
                method: "GET",
              });
              return {
                type: "featuredCarouselItem" as const,
                mangaId,
                title,
                imageUrl,
                contentRating,
                ...parseFeaturedDetails(body),
              };
            }),
          ),
        };
      }

      case "latest": {
        const { items, hasNextPage } = await this.searchSeries({ title: "" }, sort, page);
        return {
          items: items.flatMap(({ mangaId, title, imageUrl, contentRating, latestChapter }) =>
            latestChapter
              ? {
                  type: "chapterUpdatesCarouselItem",
                  mangaId,
                  title,
                  imageUrl,
                  contentRating,
                  ...latestChapter,
                }
              : [],
          ),
          metadata: hasNextPage ? { page: page + 1 } : undefined,
        };
      }

      default: {
        const { items, hasNextPage } = await this.searchSeries({ title: "" }, sort, page);
        return {
          items: items.map(({ mangaId, title, imageUrl, contentRating, chapterCount }) => ({
            type: "simpleCarouselItem",
            mangaId,
            title,
            imageUrl,
            contentRating,
            subtitle: chapterCount,
          })),
          metadata: hasNextPage ? { page: page + 1 } : undefined,
        };
      }
    }
  }

  async getAdvancedSearchForm(query: SearchQuery<SearchMetadata>): Promise<AdvancedSearchForm> {
    const [genres, tags, sources] = await Promise.all([
      this.getGenres(),
      this.getTags(),
      this.getSources(),
    ]);

    return new SearchForm(query.metadata, genres, tags, sources);
  }

  async getSortingOptions(query: SearchQuery<SearchMetadata>): Promise<SortingOption[]> {
    return query.metadata?.sort ? [] : SORTING_OPTIONS;
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const page = metadata?.page ?? 1;
    const sort = query.metadata?.sort ?? sortingOption?.id;
    const { items, hasNextPage } = await this.searchSeries(query, sort, page);

    return {
      items: items.map(({ mangaId, title, imageUrl, contentRating, chapterCount, startYear }) => ({
        mangaId,
        title,
        imageUrl,
        contentRating,
        subtitle: [chapterCount, startYear].filter(Boolean).join(" - "),
      })),
      metadata: hasNextPage ? { page: page + 1 } : undefined,
    };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    const [body, sources] = await Promise.all([
      makeRequest({ url: `${API_URL}/series/${mangaId}`, method: "GET" }),
      this.getSources(),
    ]);

    return {
      mangaId,
      mangaInfo: { ...parseMangaDetails(body, sources), shareUrl: `${DOMAIN}/series/${mangaId}` },
    };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const seriesUrl = `${API_URL}/series/${sourceManga.mangaId}`;
    const [seriesBody, sources] = await Promise.all([
      makeRequest({ url: seriesUrl, method: "GET" }),
      this.getSources(),
    ]);
    const context = parseChapterContext(seriesBody, sources);

    const chapters: ParsedChapter[] = [];
    let cursor: string | undefined;
    do {
      const url = new URL(`${seriesUrl}/books`).setQueryItem("limit", "200");
      if (cursor) url.setQueryItem("before", cursor);
      const page = parseChapters(
        await makeRequest({ url: url.toString(), method: "GET" }),
        context,
      );
      chapters.push(...page.chapters);
      cursor = page.nextCursor;
    } while (cursor);

    return chapters.map((chapter, sortingIndex) => ({ ...chapter, sourceManga, sortingIndex }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const integrityBody = await makeRequest({
      url: `${DOMAIN}/api/integrity`,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "",
    });
    const body = await makeRequest({
      url: `${API_URL}/books/${chapter.chapterId}?is_datasaver=${getDataSaver()}`,
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-integrity-token": parseIntegrityToken(integrityBody),
      },
      body: "{}",
    });

    return {
      id: chapter.chapterId,
      mangaId: chapter.sourceManga.mangaId,
      pages: parseChapterPages(body, chapter.chapterId),
    };
  }

  private async getGenres(): Promise<GenreDto[]> {
    return parseGenres(await makeRequest({ url: `${API_URL}/genres/list`, method: "GET" }));
  }

  private async getTags(): Promise<TagDto[]> {
    return parseTags(await makeRequest({ url: `${API_URL}/tags/list`, method: "GET" }));
  }

  private async getSources(): Promise<SourceDto[]> {
    const body = await makeRequest({
      url: `${API_URL}/sources/list`,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source_types: null }),
    });
    return parseSources(body);
  }

  // The discover sections and the search use the same endpoint and content settings
  private async searchSeries(
    { title, metadata = {} }: SearchQuery<SearchMetadata>,
    sort: string | undefined,
    page: number,
    size = PAGE_SIZE,
  ): Promise<ParsedSeriesList> {
    const ratings = CONTENT_RATINGS.filter(({ id }) => getContentRatings().includes(id));
    let isPornographic: boolean | undefined;
    if (!ratings.some(({ id }) => id === "pornographic")) isPornographic = false;
    else if (ratings.length === 1) isPornographic = true;

    const includedGenres: string[] = [];
    const excludedGenres: string[] = [];
    for (const [id, state] of Object.entries(metadata.genres ?? {})) {
      (state === "included" ? includedGenres : excludedGenres).push(id);
    }
    if (getSavedExcludedGenres().length > 0) {
      excludedGenres.push(...getExcludedGenres(await this.getGenres()));
    }

    const includedTags: string[] = [];
    const excludedTags = [...getCustomHiddenTags()];
    for (const [id, state] of Object.entries(metadata.tags ?? {})) {
      (state === "included" ? includedTags : excludedTags).push(id);
    }
    for (const tag of (metadata.typedTags ?? "").split(",").map((name) => name.trim())) {
      if (tag.startsWith("-")) excludedTags.push(tag.slice(1).trim());
      else if (tag) includedTags.push(tag);
    }
    const hiddenTagIds = HIDDEN_TAG_CATEGORIES.filter(({ id }) =>
      getHiddenTagCategories().includes(id),
    ).flatMap(({ tagIds }) => tagIds);

    const needsTags = includedTags.length + excludedTags.length + hiddenTagIds.length > 0;
    const tags = needsTags ? await this.getTags() : [];
    // Different tags on the website can have the same name, so always use all of them
    const findTagIds = (tag: string) => {
      const name = (tags.find(({ id }) => id === tag)?.tag_name ?? tag).trim().toLowerCase();
      const ids = tags.filter(({ tag_name }) => tag_name.trim().toLowerCase() === name);
      if (ids.length === 0) {
        throw new Error(`Unknown tag "${tag}", remove it from the search or the hidden tags`);
      }
      return ids.map(({ id }) => id);
    };

    const buildFilter = (included: string[], excluded: string[], matchAny = false) =>
      included.length + excluded.length > 0
        ? {
            values: [...new Set(included)],
            match_all: matchAny ? undefined : true,
            exclude: excluded.length > 0 ? [...new Set(excluded)] : undefined,
          }
        : undefined;

    const buildRange = (min?: number, max?: number) =>
      min === undefined && max === undefined ? undefined : { min, max };

    const url = new URL(`${API_URL}/search/series`)
      .setQueryItem("page", String(page - 1))
      .setQueryItem("size", String(size));
    if (sort && sort !== "relevance") url.setQueryItem("sort", sort);

    const body = await makeRequest({
      url: url.toString(),
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: title.trim() || undefined,
        content_rating: ratings.map((rating) => rating.title),
        age_rating: [...new Set(ratings.map(({ ageRating }) => ageRating))],
        is_pornographic: isPornographic,
        content_lang: getContentLanguages(),
        source_type: SOURCE_DISPLAY_MODES.find(({ id }) => id === getSourceDisplayMode())
          ?.sourceTypes,
        format: metadata.formats?.length ? metadata.formats : undefined,
        upload_status: metadata.statuses?.length ? metadata.statuses : undefined,
        source_id: metadata.sources?.length ? metadata.sources : undefined,
        genres: buildFilter(includedGenres, excludedGenres, metadata.matchAnyGenre),
        tags: buildFilter(
          includedTags.flatMap(findTagIds),
          [
            ...excludedTags.flatMap(findTagIds),
            ...hiddenTagIds.filter((hiddenId) => tags.some(({ id }) => id === hiddenId)),
          ],
          metadata.matchAnyTag,
        ),
        current_books: buildRange(metadata.minChapters, metadata.maxChapters),
        start_year: buildRange(metadata.minYear, metadata.maxYear),
      }),
    });

    return parseSeriesList(body, getShowSource() ? await this.getSources() : []);
  }
}

export const Kagane = new KaganeExtension();
