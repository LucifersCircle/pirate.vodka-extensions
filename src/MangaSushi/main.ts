/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  DiscoverSectionType,
  type AdvancedSearchForm,
  type Chapter,
  type ChapterDetails,
  type Cookie,
  type DiscoverSection,
  type DiscoverSectionItem,
  type ExtensionImpl,
  type PagedResults,
  type Request,
  type SearchQuery,
  type SortingOption,
  type SourceManga,
} from "@paperback/types";

import { SearchForm } from "./forms";
import {
  DOMAIN,
  PAGE_SIZE,
  SORTING_OPTIONS,
  type PageMetadata,
  type ParsedTitle,
  type SearchMetadata,
} from "./models";
import { cookieStorage, mainInterceptor, mainRateLimiter, makeRequest } from "./network";
import {
  parseChapterPages,
  parseChapters,
  parseGenres,
  parseMangaDetails,
  parsePopular,
  parseSearchResults,
} from "./parsers";
import type pbconfig from "./pbconfig";

export class MangaSushiExtension implements ExtensionImpl<typeof pbconfig> {
  async initialise(): Promise<void> {
    mainRateLimiter.registerInterceptor();
    cookieStorage.registerInterceptor();
    mainInterceptor.registerInterceptor();
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return [
      { id: "popular", title: "Popular Series", type: DiscoverSectionType.simpleCarousel },
      { id: "latest", title: "What's New", type: DiscoverSectionType.simpleCarousel },
      { id: "genres", title: "Genres", type: DiscoverSectionType.genres },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    switch (section.id) {
      case "popular": {
        const body = await makeRequest({ url: `${DOMAIN}/`, method: "GET" });
        return {
          items: parsePopular(body).map((item) => ({ ...item, type: "simpleCarouselItem" })),
        };
      }
      case "latest": {
        // The same list as on the home page, but with the genres of each title
        const results = await this.getSearchResults({ title: "" }, metadata, {
          id: "latest",
          label: "Latest",
        });
        return {
          items: results.items.map((item) => ({ ...item, type: "simpleCarouselItem" })),
          metadata: results.metadata,
        };
      }
      case "genres": {
        const body = await makeRequest({ url: `${DOMAIN}/?s=&post_type=wp-manga`, method: "GET" });
        return {
          items: parseGenres(body).map((genre) => ({
            type: "genresCarouselItem",
            name: genre.title,
            searchQuery: { title: "", metadata: { genres: [genre.id] } },
          })),
        };
      }
      default:
        throw new Error(`Unknown discover section ${section.id}`);
    }
  }

  async getAdvancedSearchForm(query: SearchQuery<SearchMetadata>): Promise<AdvancedSearchForm> {
    const body = await makeRequest({ url: `${DOMAIN}/?s=&post_type=wp-manga`, method: "GET" });

    return new SearchForm(query.metadata, parseGenres(body));
  }

  async getSortingOptions(): Promise<SortingOption[]> {
    return SORTING_OPTIONS;
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<ParsedTitle>> {
    const page = metadata?.page ?? 1;
    const filters = query.metadata;
    // The website doesn't find titles with curly quotes, while it does display them
    const title = query.title.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    const parameters = [
      `s=${encodeURIComponent(title)}`,
      "post_type=wp-manga",
      `m_orderby=${sortingOption?.id ?? ""}`,
      `op=${filters?.condition ?? ""}`,
      `author=${encodeURIComponent(filters?.author ?? "")}`,
      `artist=${encodeURIComponent(filters?.artist ?? "")}`,
      `release=${encodeURIComponent(filters?.release ?? "")}`,
      `adult=${filters?.adult ?? ""}`,
      ...(filters?.genres ?? []).map((genre) => `genre%5B%5D=${genre}`),
      ...(filters?.statuses ?? []).map((status) => `status%5B%5D=${status}`),
    ];
    const body = await makeRequest({
      url: `${DOMAIN}/page/${page}/?${parameters.join("&")}`,
      method: "GET",
    });
    const { items, total } = parseSearchResults(body);

    return { items, metadata: page * PAGE_SIZE < total ? { page: page + 1 } : undefined };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    const body = await makeRequest({ url: `${DOMAIN}/manga/${mangaId}/`, method: "GET" });

    return { mangaId, mangaInfo: parseMangaDetails(body) };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const body = await makeRequest({
      url: `${DOMAIN}/manga/${sourceManga.mangaId}/ajax/chapters/`,
      method: "POST",
    });

    return parseChapters(body).map((chapter) => ({ ...chapter, sourceManga }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const mangaId = chapter.sourceManga.mangaId;
    const body = await makeRequest({
      url: `${DOMAIN}/manga/${mangaId}/${chapter.chapterId}/`,
      method: "GET",
    });

    return { id: chapter.chapterId, mangaId, pages: parseChapterPages(body) };
  }

  async cloudflareBypassCompleted(
    _request: Request,
    cookies: Cookie[],
    _localStorage: Record<string, string>,
  ): Promise<void> {
    for (const cookie of cookies) cookieStorage.setCookie(cookie);
  }
}

export const MangaSushi = new MangaSushiExtension();
