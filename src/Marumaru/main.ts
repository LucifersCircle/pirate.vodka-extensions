/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  DiscoverSectionType,
  type Chapter,
  type ChapterDetails,
  type Cookie,
  type DiscoverSection,
  type DiscoverSectionItem,
  type ExtensionImpl,
  type Metadata,
  type PagedResults,
  type Request,
  type SearchQuery,
  type SourceManga,
} from "@paperback/types";

import { DOMAIN, DOMAIN_API, type PageMetadata, type ParsedTitle } from "./models";
import { cookieStorage, mainInterceptor, mainRateLimiter, makeRequest } from "./network";
import { parseChapterPages, parseChapters, parseMangaDetails, parseTitleList } from "./parsers";
import type pbconfig from "./pbconfig";

export class MarumaruExtension implements ExtensionImpl<typeof pbconfig> {
  async initialise(): Promise<void> {
    mainRateLimiter.registerInterceptor();
    cookieStorage.registerInterceptor();
    mainInterceptor.registerInterceptor();
  }

  async cloudflareBypassCompleted(_request: Request, cookies: Cookie[]): Promise<void> {
    for (const cookie of cookies) cookieStorage.setCookie(cookie);
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return [{ id: "catalog", title: "Manga", type: DiscoverSectionType.simpleCarousel }];
  }

  async getDiscoverSectionItems(
    _section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    const results = await this.getSearchResults({ title: "" }, metadata);

    return {
      items: results.items.map((item) => ({ ...item, type: "simpleCarouselItem" })),
      metadata: results.metadata,
    };
  }

  async getSearchResults(
    query: SearchQuery<Metadata>,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<ParsedTitle>> {
    // The first page is 0
    const page = metadata?.page ?? 0;
    const title = query.title.trim();
    const body = await makeRequest({
      url: title
        ? `${DOMAIN}/api/search?q=${encodeURIComponent(title)}&page=${page}&media=MANHWA&sort=LATEST`
        : `${DOMAIN}/api/works?mediaType=MANHWA&page=${page}&size=49`,
      method: "GET",
    });
    const { items, hasNextPage } = parseTitleList(body);

    return { items, metadata: hasNextPage ? { page: page + 1 } : undefined };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    const body = await makeRequest({ url: `${DOMAIN}/api/works/${mangaId}`, method: "GET" });

    return {
      mangaId,
      mangaInfo: { ...parseMangaDetails(body), shareUrl: `${DOMAIN}/manhwa/${mangaId}` },
    };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const body = await makeRequest({
      url: `${DOMAIN_API}/works/${sourceManga.mangaId}`,
      method: "GET",
    });

    return parseChapters(body).map((chapter) => ({ ...chapter, sourceManga }));
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const body = await makeRequest({
      url: `${DOMAIN_API}/episodes/${chapter.chapterId}`,
      method: "GET",
    });

    return {
      id: chapter.chapterId,
      mangaId: chapter.sourceManga.mangaId,
      pages: parseChapterPages(body),
    };
  }
}

export const Marumaru = new MarumaruExtension();
