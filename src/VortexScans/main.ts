/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  DiscoverSectionType,
  URL,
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
import {
  CHAPTERS_PAGE_SIZE,
  DISCOVER_GENRES,
  DOMAIN,
  DOMAIN_API,
  PAGE_SIZE,
  SORTING_OPTIONS,
  type PageMetadata,
  type SearchMetadata,
} from "./models";
import { cookieStorageInterceptor, mainInterceptor, mainRateLimiter, makeRequest } from "./network";
import {
  parseChapterPages,
  parseChapters,
  parseCollection,
  parseCollections,
  parseGenres,
  parseHomepage,
  parseMangaDetails,
  parseTitleList,
} from "./parsers";
import type pbconfig from "./pbconfig";

export class VortexScansExtension implements ExtensionImpl<typeof pbconfig> {
  async initialise(): Promise<void> {
    cookieStorageInterceptor.registerInterceptor();
    mainInterceptor.registerInterceptor();
    mainRateLimiter.registerInterceptor();
    Application.setRedirectHandler(Application.Selector(mainInterceptor, "handleRedirect"));
  }

  async cloudflareBypassCompleted(_request: Request, cookies: Cookie[]): Promise<void> {
    for (const cookie of cookies) cookieStorageInterceptor.setCookie(cookie);
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return [
      { id: "featured", title: "Featured", type: DiscoverSectionType.prominentCarousel },
      { id: "popular-today", title: "Popular Today", type: DiscoverSectionType.prominentCarousel },
      { id: "pinned-series", title: "Pinned Series", type: DiscoverSectionType.simpleCarousel },
      { id: "release-filters", title: "Browse Releases", type: DiscoverSectionType.genres },
      { id: "collections", title: "Collections", type: DiscoverSectionType.genres },
      { id: "most-popular", title: "Most Popular", type: DiscoverSectionType.simpleCarousel },
      { id: "genres", title: "Genres", type: DiscoverSectionType.genres },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: PageMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    switch (section.id) {
      case "featured":
      case "popular-today": {
        const body = await makeRequest({ url: DOMAIN, method: "GET" });
        const { featured, popularToday } = parseHomepage(body);
        const items = section.id === "featured" ? featured : popularToday;

        return { items: items.map((item) => ({ ...item, type: "prominentCarouselItem" })) };
      }
      case "pinned-series":
      case "most-popular": {
        const page = metadata?.page ?? 1;
        const list =
          section.id === "pinned-series"
            ? "posts?isNovel=false&tag=pinned"
            : "query?orderBy=totalViews&orderDirection=desc";
        const body = await makeRequest({
          url: `${DOMAIN_API}/${list}&page=${page}&perPage=${PAGE_SIZE}`,
          method: "GET",
        });
        const { items, totalCount } = parseTitleList(body);

        return {
          items: items.map((item) => ({ ...item, type: "simpleCarouselItem" })),
          metadata: page * PAGE_SIZE < totalCount ? { page: page + 1 } : undefined,
        };
      }
      case "release-filters":
        return {
          items: [
            {
              type: "genresCarouselItem",
              name: "Latest",
              searchQuery: { title: "", metadata: { tag: "latestUpdatePinned" } },
            },
            {
              type: "genresCarouselItem",
              name: "New",
              searchQuery: { title: "", metadata: { tag: "new" } },
            },
          ],
        };
      case "collections": {
        const body = await makeRequest({ url: `${DOMAIN_API}/collections`, method: "GET" });

        return {
          items: parseCollections(body).map(({ id, title }) => ({
            type: "genresCarouselItem",
            name: title,
            searchQuery: { title: "", metadata: { collection: id } },
          })),
        };
      }
      case "genres": {
        const body = await makeRequest({ url: `${DOMAIN_API}/genres`, method: "GET" });
        const genres = parseGenres(body);

        return {
          items: DISCOVER_GENRES.flatMap((name) => {
            const genre = genres.find(({ title }) => title.toLowerCase() === name.toLowerCase());
            if (!genre) return [];

            return {
              type: "genresCarouselItem",
              name,
              searchQuery: { title: "", metadata: { genres: { [genre.id]: "included" } } },
            };
          }),
        };
      }
      default:
        throw new Error(`Unknown discover section: ${section.id}`);
    }
  }

  async getAdvancedSearchForm(query: SearchQuery<SearchMetadata>): Promise<AdvancedSearchForm> {
    const body = await makeRequest({ url: `${DOMAIN_API}/genres`, method: "GET" });

    return new SearchForm(query.metadata, parseGenres(body));
  }

  async getSortingOptions(query: SearchQuery<SearchMetadata>): Promise<SortingOption[]> {
    return query.metadata?.tag || query.metadata?.collection ? [] : SORTING_OPTIONS;
  }

  async getSearchResults(
    query: SearchQuery<SearchMetadata>,
    metadata: PageMetadata | undefined,
    sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const { status, type, genres = {}, tag, collection } = query.metadata ?? {};

    if (collection) {
      const url = `${DOMAIN_API}/collections/${collection}`;
      return { items: parseCollection(await makeRequest({ url, method: "GET" })) };
    }

    const page = metadata?.page ?? 1;
    const url = new URL(`${DOMAIN_API}/${tag ? "posts" : "query"}`)
      .setQueryItem("page", page.toString())
      .setQueryItem("perPage", PAGE_SIZE.toString());

    if (tag) {
      url.setQueryItem("isNovel", "false").setQueryItem("tag", tag);
    } else {
      const sorting = sortingOption?.id ?? "lastChapterAddedAt:desc";
      const [orderBy = "", orderDirection = ""] = sorting.split(":");
      const genreIds = Object.keys(genres);
      const included = genreIds.filter((id) => genres[id] === "included");
      const excluded = genreIds.filter((id) => genres[id] === "excluded");

      url.setQueryItem("orderBy", orderBy).setQueryItem("orderDirection", orderDirection);
      if (query.title.trim()) url.setQueryItem("searchTerm", query.title.trim());
      if (status) url.setQueryItem("seriesStatus", status);
      if (type) url.setQueryItem("seriesType", type);
      if (included.length > 0) url.setQueryItem("genreIds", included.join(","));
      if (excluded.length > 0) url.setQueryItem("excludedGenreIds", excluded.join(","));
    }

    const body = await makeRequest({ url: url.toString(), method: "GET" });
    const { items, totalCount } = parseTitleList(body);

    return { items, metadata: page * PAGE_SIZE < totalCount ? { page: page + 1 } : undefined };
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    // The mangaId is "id:slug", while titles saved by the first versions use "/" or "|"
    const [postId] = mangaId.split(/[:/|]/);
    const body = await makeRequest({ url: `${DOMAIN_API}/post?postId=${postId}`, method: "GET" });

    return { mangaId, mangaInfo: parseMangaDetails(body) };
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const [postId = ""] = sourceManga.mangaId.split(/[:/|]/);
    const chapters: Chapter[] = [];

    let skip = 0;
    let hasNextPage = true;
    while (hasNextPage) {
      const url = new URL(`${DOMAIN_API}/chapters`)
        .setQueryItem("postId", postId)
        .setQueryItem("skip", skip.toString())
        .setQueryItem("take", CHAPTERS_PAGE_SIZE.toString())
        .setQueryItem("order", "desc");
      const body = await makeRequest({ url: url.toString(), method: "GET" });
      const page = parseChapters(body);

      chapters.push(...page.chapters.map((chapter) => ({ ...chapter, sourceManga })));
      skip += CHAPTERS_PAGE_SIZE;
      hasNextPage = skip < page.totalCount;
    }

    return chapters;
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const { mangaId, mangaInfo } = chapter.sourceManga;
    // The slug from the details is preferred, since the website can change it
    const slug =
      mangaInfo.additionalInfo?.slug ?? decodeURIComponent(mangaId.split(/[:/|]/)[1] ?? "");
    const body = await makeRequest({
      url: `${DOMAIN}/series/${encodeURIComponent(slug)}/${chapter.chapterId}`,
      method: "GET",
    });

    return { id: chapter.chapterId, mangaId, pages: parseChapterPages(body) };
  }
}

export const VortexScans = new VortexScansExtension();
