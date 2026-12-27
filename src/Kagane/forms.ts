/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Inkdex */

import {
  AdvancedSearchForm,
  closureSelector,
  Form,
  InputRow,
  Section,
  SelectRow,
  ToggleRow,
  TriStateSelectRow,
  type FormItemElement,
  type FormSectionElement,
  type Tag,
} from "@paperback/types";

import {
  CHAPTER_TITLE_MODES,
  CONTENT_RATINGS,
  FORMATS,
  HIDDEN_TAG_CATEGORIES,
  LANGUAGES,
  POPULAR_TAGS,
  SOURCE_DISPLAY_MODES,
  STATUSES,
  type GenreDto,
  type SearchMetadata,
  type SourceDto,
  type TagDto,
} from "./models";

export function getContentLanguages(): string[] {
  return (Application.getState("kagane-content-languages") as string[] | undefined) ?? ["en"];
}

export function setContentLanguages(value: string[]): void {
  Application.setState(value, "kagane-content-languages");
}

export function getContentRatings(): string[] {
  const value = Application.getState("kagane-content-rating") as string[] | string | undefined;
  // The first versions saved only the highest allowed rating
  if (typeof value === "string") {
    const ratings = CONTENT_RATINGS.map(({ id }) => id);
    return ratings.slice(0, ratings.indexOf(value) + 1);
  }
  return value ?? ["safe", "suggestive"];
}

export function setContentRatings(value: string[]): void {
  Application.setState(value, "kagane-content-rating");
}

export function getSourceDisplayMode(): string {
  return (Application.getState("kagane-source-display-mode") as string | undefined) ?? "all";
}

export function setSourceDisplayMode(value: string): void {
  Application.setState(value, "kagane-source-display-mode");
}

// The first versions saved the names of the genres instead of their IDs
export function getExcludedGenres(genres: GenreDto[]): string[] {
  const saved = getSavedExcludedGenres().map((genre) => genre.toLowerCase());
  return genres
    .filter(
      (genre) =>
        saved.includes(genre.id.toLowerCase()) || saved.includes(genre.genre_name.toLowerCase()),
    )
    .map((genre) => genre.id);
}

export function getSavedExcludedGenres(): string[] {
  return (Application.getState("kagane-excluded-genres") as string[] | undefined) ?? [];
}

export function setExcludedGenres(value: string[]): void {
  Application.setState(value, "kagane-excluded-genres");
}

export function getHiddenTagCategories(): string[] {
  return (Application.getState("kagane-hidden-tag-categories") as string[] | undefined) ?? [];
}

export function setHiddenTagCategories(value: string[]): void {
  Application.setState(value, "kagane-hidden-tag-categories");
}

export function getCustomHiddenTags(): string[] {
  return (Application.getState("kagane-custom-hidden-tags") as string[] | undefined) ?? [];
}

export function setCustomHiddenTags(value: string[]): void {
  Application.setState(value, "kagane-custom-hidden-tags");
}

export function getShowEdition(): boolean {
  return (Application.getState("kagane-show-edition") as boolean | undefined) ?? false;
}

export function setShowEdition(value: boolean): void {
  Application.setState(value, "kagane-show-edition");
}

export function getShowSource(): boolean {
  return (Application.getState("kagane-show-source") as boolean | undefined) ?? false;
}

export function setShowSource(value: boolean): void {
  Application.setState(value, "kagane-show-source");
}

export function getChapterTitleMode(): string {
  return (Application.getState("kagane-chapter-title-mode") as string | undefined) ?? "optional";
}

export function setChapterTitleMode(value: string): void {
  Application.setState(value, "kagane-chapter-title-mode");
}

export function getDataSaver(): boolean {
  return (Application.getState("kagane-data-saver") as boolean | undefined) ?? false;
}

export function setDataSaver(value: boolean): void {
  Application.setState(value, "kagane-data-saver");
}

export class SettingsForm extends Form {
  constructor(private readonly genres: GenreDto[]) {
    super();
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section(
        {
          id: "content",
          footer:
            "Safe: Family-friendly content suitable for all ages. No mature themes.\n\nSuggestive: Includes mild fan service, romantic themes, and suggestive content.\n\nErotica: Includes sexual content, violence, and mature themes. Not explicit pornography.\n\nPornographic: Explicit sexual material.",
        },
        [
          SelectRow("content-languages", {
            title: "Content Languages",
            layout: "list",
            items: LANGUAGES,
            value: getContentLanguages(),
            minItemCount: 1,
            maxItemCount: LANGUAGES.length,
            onValueChange: closureSelector(this, "content-languages", async (value: string[]) => {
              setContentLanguages(value);
              this.reloadContent();
            }),
          }),
          SelectRow("content-rating", {
            title: "Content Rating",
            layout: "list",
            items: CONTENT_RATINGS,
            value: getContentRatings(),
            minItemCount: 1,
            maxItemCount: CONTENT_RATINGS.length,
            onValueChange: closureSelector(this, "content-rating", async (value: string[]) => {
              setContentRatings(value);
              this.reloadContent();
            }),
          }),
          SelectRow("source-display-mode", {
            title: "Sources",
            layout: "list",
            items: SOURCE_DISPLAY_MODES,
            value: [getSourceDisplayMode()],
            minItemCount: 1,
            maxItemCount: 1,
            onValueChange: closureSelector(this, "source-display-mode", async (value: string[]) => {
              setSourceDisplayMode(value[0] ?? "all");
              this.reloadContent();
            }),
          }),
          SelectRow("excluded-genres", {
            title: "Excluded Genres",
            layout: "list",
            items: this.genres.map((genre) => ({ id: genre.id, title: genre.genre_name })),
            value: getExcludedGenres(this.genres),
            minItemCount: 0,
            maxItemCount: this.genres.length,
            onValueChange: closureSelector(this, "excluded-genres", async (value: string[]) => {
              setExcludedGenres(value);
              this.reloadContent();
            }),
          }),
          SelectRow("hidden-tag-categories", {
            title: "Hidden Tags",
            layout: "list",
            items: HIDDEN_TAG_CATEGORIES,
            value: getHiddenTagCategories(),
            minItemCount: 0,
            maxItemCount: HIDDEN_TAG_CATEGORIES.length,
            onValueChange: closureSelector(
              this,
              "hidden-tag-categories",
              async (value: string[]) => {
                setHiddenTagCategories(value);
                this.reloadContent();
              },
            ),
          }),
          InputRow("custom-hidden-tags", {
            title: "Custom Hidden Tags (comma-separated)",
            value: getCustomHiddenTags().join(", "),
            onValueChange: closureSelector(this, "custom-hidden-tags", async (value: string) => {
              setCustomHiddenTags(
                value
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              );
              this.reloadContent();
            }),
          }),
        ],
      ),
      Section("display", [
        ToggleRow("show-edition", {
          title: "Show Edition in Title",
          value: getShowEdition(),
          onValueChange: closureSelector(this, "show-edition", async (value: boolean) => {
            setShowEdition(value);
            this.reloadForm();
          }),
        }),
        ToggleRow("show-source", {
          title: "Show Source in Title",
          value: getShowSource(),
          onValueChange: closureSelector(this, "show-source", async (value: boolean) => {
            setShowSource(value);
            this.reloadContent();
          }),
        }),
        SelectRow("chapter-title-mode", {
          title: "Chapter Title Format",
          layout: "list",
          items: CHAPTER_TITLE_MODES,
          value: [getChapterTitleMode()],
          minItemCount: 1,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "chapter-title-mode", async (value: string[]) => {
            setChapterTitleMode(value[0] ?? "optional");
            this.reloadForm();
          }),
        }),
      ]),
      Section("reader", [
        ToggleRow("data-saver", {
          title: "Data Saver",
          value: getDataSaver(),
          onValueChange: closureSelector(this, "data-saver", async (value: boolean) => {
            setDataSaver(value);
            this.reloadForm();
          }),
        }),
      ]),
    ];
  }

  // For the settings that change what the discover sections show
  private reloadContent(): void {
    Application.invalidateDiscoverSections();
    this.reloadForm();
  }
}

export class SearchForm extends AdvancedSearchForm {
  private readonly metadata: SearchMetadata;
  private readonly genres: Tag[];
  private readonly tags: Tag[];
  private readonly sources: Tag[];
  private readonly ranges: Record<"minChapters" | "maxChapters" | "minYear" | "maxYear", string>;

  constructor(
    metadata: SearchMetadata | undefined,
    genres: GenreDto[],
    tags: TagDto[],
    sources: SourceDto[],
  ) {
    super();
    this.metadata = { ...metadata };
    this.ranges = {
      minChapters: String(metadata?.minChapters ?? ""),
      maxChapters: String(metadata?.maxChapters ?? ""),
      minYear: String(metadata?.minYear ?? ""),
      maxYear: String(metadata?.maxYear ?? ""),
    };

    this.genres = genres.map((genre) => ({ id: genre.id, title: genre.genre_name }));
    this.tags = POPULAR_TAGS.flatMap((title) => {
      const tag = tags.find(({ tag_name }) => tag_name.toLowerCase() === title.toLowerCase());
      return tag ? [{ id: tag.id, title }] : [];
    });

    const sourceTypes = SOURCE_DISPLAY_MODES.find(
      ({ id }) => id === getSourceDisplayMode(),
    )?.sourceTypes?.map((type) => type.toLowerCase());
    this.sources = sources
      .filter((source) => !sourceTypes || sourceTypes.includes(source.source_type.toLowerCase()))
      .map((source) => ({ id: source.source_id, title: source.title }));
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section("general", [
        this.selectRow("formats", "Format", FORMATS),
        this.selectRow("statuses", "Upload Status", STATUSES),
        this.selectRow("sources", "Sources", this.sources),
      ]),
      Section("genres", [
        this.triStateRow("genres", "Genres", this.genres),
        this.toggleRow("matchAnyGenre", "Match Any Selected Genre"),
      ]),
      Section({ id: "tags", footer: "Type tags like: romance, -gore" }, [
        this.triStateRow("tags", "Tags", this.tags),
        InputRow("typedTags", {
          title: "Tags (typed)",
          value: this.metadata.typedTags ?? "",
          onValueChange: closureSelector(this, "typedTags", async (value: string) => {
            this.metadata.typedTags = value;
          }),
        }),
        this.toggleRow("matchAnyTag", "Match Any Selected Tag"),
      ]),
      Section({ id: "ranges", footer: "Chapters are counted by the number of uploads." }, [
        this.rangeRow("minChapters", "Minimum Chapters"),
        this.rangeRow("maxChapters", "Maximum Chapters"),
        this.rangeRow("minYear", "Earliest Start Year"),
        this.rangeRow("maxYear", "Latest Start Year"),
      ]),
    ];
  }

  override async formDidSubmit(): Promise<void> {
    if (Object.values(this.ranges).some((value) => !/^\d*$/.test(value.trim()))) {
      throw new Error("Chapter counts and start years must be whole numbers");
    }
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return {
      ...this.metadata,
      minChapters: this.ranges.minChapters.trim() ? Number(this.ranges.minChapters) : undefined,
      maxChapters: this.ranges.maxChapters.trim() ? Number(this.ranges.maxChapters) : undefined,
      minYear: this.ranges.minYear.trim() ? Number(this.ranges.minYear) : undefined,
      maxYear: this.ranges.maxYear.trim() ? Number(this.ranges.maxYear) : undefined,
    };
  }

  private selectRow(
    id: "formats" | "statuses" | "sources",
    title: string,
    items: Tag[],
  ): FormItemElement<unknown> {
    return SelectRow(id, {
      title,
      layout: "flow",
      items,
      value: this.metadata[id] ?? [],
      minItemCount: 0,
      maxItemCount: items.length,
      onValueChange: closureSelector(this, id, async (value: string[]) => {
        this.metadata[id] = value;
        this.reloadForm();
      }),
    });
  }

  private triStateRow(
    id: "genres" | "tags",
    title: string,
    items: Tag[],
  ): FormItemElement<unknown> {
    return TriStateSelectRow(id, {
      title,
      layout: "flow",
      items,
      value: this.metadata[id] ?? {},
      allowExclusion: true,
      allowEmptySelection: true,
      onValueChange: closureSelector(this, id, async (value: SearchMetadata["genres"]) => {
        this.metadata[id] = value;
        this.reloadForm();
      }),
    });
  }

  private toggleRow(id: "matchAnyGenre" | "matchAnyTag", title: string): FormItemElement<unknown> {
    return ToggleRow(id, {
      title,
      value: this.metadata[id] ?? false,
      onValueChange: closureSelector(this, id, async (value: boolean) => {
        this.metadata[id] = value;
        this.reloadForm();
      }),
    });
  }

  private rangeRow(id: keyof typeof this.ranges, title: string): FormItemElement<unknown> {
    return InputRow(id, {
      title,
      value: this.ranges[id],
      onValueChange: closureSelector(this, id, async (value: string) => {
        this.ranges[id] = value;
      }),
    });
  }
}
