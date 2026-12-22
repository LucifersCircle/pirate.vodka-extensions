import type { SourceManga } from "@paperback/types";
import { URL } from "@paperback/types";
import { DOMAIN_API } from "../shared/models";
import type { VortexPostResponse } from "../shared/models";
import { assertMangaAllowed, contentSettings, withContentSettings } from "../shared/content";
import { parseMangaId } from "../shared/utils";
import { fetchJSON } from "../../services/network";
import { parseMangaDetails } from "./parsers";

const checked = new Map<string, { revision: number; expires: number }>();
export async function ensureMangaAllowed(manga: SourceManga): Promise<void> {
  assertMangaAllowed(manga);
  const settings = contentSettings(),
    cached = checked.get(manga.mangaId);
  if (
    settings.excludeNSFW &&
    (!cached || cached.revision !== settings.revision || cached.expires <= Date.now())
  )
    await new MangaProvider().getMangaDetails(manga.mangaId);
  assertMangaAllowed(manga);
}
export class MangaProvider {
  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    return withContentSettings(async () => {
      const manga = await this.fetchMangaDetails(mangaId);
      assertMangaAllowed(manga);
      checked.delete(mangaId);
      checked.set(mangaId, { revision: contentSettings().revision, expires: Date.now() + 180_000 });
      if (checked.size > 128) checked.delete(checked.keys().next().value!);
      return manga;
    });
  }
  private async fetchMangaDetails(mangaId: string): Promise<SourceManga> {
    const { id } = parseMangaId(mangaId);
    const url = new URL(DOMAIN_API).addPathComponent("post").setQueryItem("postId", id).toString();
    const { post } = await fetchJSON<VortexPostResponse>({ url, method: "GET" });

    if (!post || String(post.id) !== id || !post.slug || !post.postTitle) {
      throw new Error(`VortexScans returned invalid manga details for id: ${id}`);
    }
    return parseMangaDetails(post, mangaId);
  }
}
