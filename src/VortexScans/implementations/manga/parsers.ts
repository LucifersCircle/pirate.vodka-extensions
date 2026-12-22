import type { SourceManga } from "@paperback/types";
import {
  contentRating,
  sourceNames,
  observeContent,
  serializeSearchCover,
} from "../shared/content";
import { DOMAIN } from "../shared/models";
import type { VortexPost } from "../shared/models";
import { buildMangaId } from "../shared/utils";

export function parseMangaDetails(
  post: VortexPost,
  mangaId = buildMangaId(post.id, post.slug),
): SourceManga {
  observeContent(mangaId, sourceNames(post));
  const synopsis = Application.decodeHTMLEntities(
    (post.postContent ?? "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|pre|div)>/gi, "\n\n")
      .replace(/<[^>]+>/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
  const secondaryTitles = post.alternativeTitles
    ? post.alternativeTitles
        .split(/[,\n]/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    : [];

  return {
    mangaId,
    mangaInfo: {
      primaryTitle: Application.decodeHTMLEntities(post.postTitle),
      secondaryTitles,
      thumbnailUrl: serializeSearchCover(post.featuredImage || ""),
      synopsis,
      status: post.seriesStatus ?? "UNKNOWN",
      contentRating: contentRating(mangaId),

      tagGroups:
        post.genres && post.genres.length > 0
          ? [
              {
                id: "genres",
                title: "Genres",
                tags: post.genres
                  .filter(
                    (g) => Number.isSafeInteger(g.id) && g.id > 0 && typeof g.name === "string",
                  )
                  .map((g) => ({
                    id: g.id.toString(),
                    title: g.name,
                  })),
              },
            ]
          : [],

      additionalInfo: {
        slug: post.slug,
      },

      shareUrl: `${DOMAIN}/series/${post.slug}`,
    },
  };
}
