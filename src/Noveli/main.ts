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
import { cookieStorage, mainInterceptor, makeRequest, rateLimiter } from "./network";
import {
  parseChapterHtml,
  parseChapters,
  parseMangaDetails,
  parseNovelList,
  parseRankings,
  parseTags,
} from "./parsers";
import type pbconfig from "./pbconfig";

export class NoveliExtension implements ExtensionImpl<typeof pbconfig> {
  async initialise(): Promise<void> {
    rateLimiter.registerInterceptor();
    cookieStorage.registerInterceptor();
    mainInterceptor.registerInterceptor();
  }

  async cloudflareBypassCompleted(_request: Request, cookies: Cookie[]): Promise<void> {
    for (const cookie of cookies) cookieStorage.setCookie(cookie);
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    const type = DiscoverSectionType.simpleCarousel;

    // Except for the catalog, the IDs match the names of the website's rankings
    return [
      { id: "translatedRanking", title: "Translated by Novelito", type },
      { id: "trendingRanking", title: "Trending Novels", type },
      { id: "recentlyUpdated", title: "Latest Chapter Updates", type },
      { id: "topRated", title: "Top Rated by Readers", type },
      { id: "completedRanking", title: "Completed & Bingeable", type },
      { id: "catalog", title: "Explore Web Novels", type },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    if (section.id === "catalog") {
      const page = metadata?.page ?? 1;
      const body = await makeRequest({
        url: `${DOMAIN}/api/novels?sort=popular&page=${page}&limit=36`,
        method: "GET",
      });
      const { items, hasNextPage } = parseNovelList(body);

      return {
        items: items.map((item) => ({ ...item, type: "simpleCarouselItem" })),
        metadata: hasNextPage ? { page: page + 1 } : undefined,
      };
    }

    const body = await makeRequest({ url: `${DOMAIN}/api/novels/rankings`, method: "GET" });
    const items = parseRankings(body)[section.id];
    if (!items) throw new Error(`No ${section.title} ranking found in the rankings response`);

    return { items: items.map((item) => ({ ...item, type: "simpleCarouselItem" })) };
  }

  async getSortingOptions(): Promise<SortingOption[]> {
    return SORTING_OPTIONS;
  }

  async getAdvancedSearchForm(query: SearchQuery<SearchMetadata>): Promise<AdvancedSearchForm> {
    const body = await makeRequest({ url: `${DOMAIN}/api/novels/tags`, method: "GET" });

    return new SearchForm(query.metadata, parseTags(body));
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const page = metadata?.page ?? 1;
    const title = query.title.trim();
    const { genres, status } = query.metadata ?? {};

    let url = `${DOMAIN}/api/novels?sort=${sortingOption?.id ?? "popular"}&page=${page}&limit=36`;
    if (title) url += `&search=${encodeURIComponent(title)}`;
    if (genres?.length) url += `&genres=${encodeURIComponent(genres.join(","))}`;
    if (status) url += `&status=${status}`;

    const body = await makeRequest({ url, method: "GET" });
    const { items, hasNextPage } = parseNovelList(body);

    return { items, metadata: hasNextPage ? { page: page + 1 } : undefined };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    const body = await makeRequest({ url: `${DOMAIN}/api/novels/${mangaId}`, method: "GET" });

    return { mangaId, mangaInfo: parseMangaDetails(body) };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const body = await makeRequest({
      url: `${DOMAIN}/api/novels/${sourceManga.mangaId}/chapters`,
      method: "GET",
    });

    return parseChapters(body).map((chapter) => ({ ...chapter, sourceManga }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const mangaId = chapter.sourceManga.mangaId;
    const body = await makeRequest({
      url: `${DOMAIN}/api/novels/${mangaId}/chapters/${chapter.chapterId}`,
      method: "GET",
    });

    return { id: chapter.chapterId, mangaId, type: "html", html: parseChapterHtml(body) };
  }
}

export const Noveli = new NoveliExtension();
