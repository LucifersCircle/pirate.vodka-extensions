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
  type SearchResultItem,
  type SortingOption,
  type SourceManga,
} from "@paperback/types";

import { SearchForm } from "./forms";
import { DOMAIN, SORTING_OPTIONS, type PageMetadata, type SearchMetadata } from "./models";
import {
  cookieStorage,
  mainInterceptor,
  mainRateLimiter,
  makeRequest,
  requireImageAccess,
} from "./network";
import {
  parseChapterPages,
  parseChapters,
  parseHome,
  parseMangaDetails,
  parseTitleList,
} from "./parsers";
import type pbconfig from "./pbconfig";

export class MangaStashExtension implements ExtensionImpl<typeof pbconfig> {
  async initialise(): Promise<void> {
    mainRateLimiter.registerInterceptor();
    cookieStorage.registerInterceptor();
    mainInterceptor.registerInterceptor();
  }

  async cloudflareBypassCompleted(_request: Request, cookies: Cookie[]): Promise<void> {
    for (const cookie of cookies) cookieStorage.setCookie(cookie);
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return [
      { id: "popular", title: "Popular Now", type: DiscoverSectionType.simpleCarousel },
      { id: "latest", title: "Latest Updates", type: DiscoverSectionType.simpleCarousel },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    const body = await makeRequest({ url: `${DOMAIN}/`, method: "GET" });
    const { popular, latest } = parseHome(body);
    const items = section.id === "popular" ? popular : latest;

    return { items: items.map((item) => ({ ...item, type: "simpleCarouselItem" })) };
  }

  // The search page sorts by relevance and has no sorting options
  async getSortingOptions(query: SearchQuery<SearchMetadata>): Promise<SortingOption[]> {
    return query.title.trim() ? [] : SORTING_OPTIONS;
  }

  async getAdvancedSearchForm(query: SearchQuery<SearchMetadata>): Promise<AdvancedSearchForm> {
    return new SearchForm(query.metadata);
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const page = metadata?.page ?? 1;
    const title = query.title.trim();
    const filters = Object.entries(query.metadata ?? {}).flatMap(([id, value]) =>
      [value]
        .flat()
        .filter(Boolean)
        .map((item) => `${id === "rating" ? id : `${id}[]`}=${encodeURIComponent(item)}`),
    );

    const params = [`page=${page}`, ...filters];
    if (title) params.push(`q=${encodeURIComponent(title)}`);
    if (!title && sortingOption) params.push(`sort=${sortingOption.id}`);

    // Only the browse page supports filters, while the search page has more relevant results
    const path = title && filters.length === 0 ? "search" : "browse/";
    const body = await makeRequest({
      url: `${DOMAIN}/${path}?${params.join("&")}`,
      method: "GET",
    });
    const { items, hasNextPage } = parseTitleList(body);

    return { items, metadata: hasNextPage ? { page: page + 1 } : undefined };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    const body = await makeRequest({ url: `${DOMAIN}/${mangaId}/`, method: "GET" });

    return {
      mangaId,
      mangaInfo: { ...parseMangaDetails(body), shareUrl: `${DOMAIN}/${mangaId}/` },
    };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const body = await makeRequest({ url: `${DOMAIN}/${sourceManga.mangaId}/`, method: "GET" });

    return parseChapters(body).map((chapter) => ({ ...chapter, sourceManga }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    // The chapter ID includes the manga ID, such as "one-piece-240tqg/chapter-1"
    const url = `${DOMAIN}/${chapter.chapterId}`;
    await requireImageAccess(url);
    const body = await makeRequest({ url, method: "GET" });

    return {
      id: chapter.chapterId,
      mangaId: chapter.sourceManga.mangaId,
      pages: parseChapterPages(body),
    };
  }
}

export const MangaStash = new MangaStashExtension();
