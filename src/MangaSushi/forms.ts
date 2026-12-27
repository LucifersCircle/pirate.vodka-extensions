/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  AdvancedSearchForm,
  ButtonRow,
  closureSelector,
  InputRow,
  Section,
  SelectRow,
  type FormSectionElement,
  type Tag,
} from "@paperback/types";

import { ADULT_CONTENT_OPTIONS, GENRE_CONDITIONS, STATUSES, type SearchMetadata } from "./models";

export class SearchForm extends AdvancedSearchForm {
  private filters: SearchMetadata;

  constructor(
    metadata: SearchMetadata | undefined,
    private genres: Tag[],
  ) {
    super();
    this.filters = { ...metadata };
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section("filters", [
        SelectRow("genres", {
          title: "Genres",
          layout: "list",
          items: this.genres,
          value: this.filters.genres ?? [],
          minItemCount: 0,
          maxItemCount: this.genres.length,
          onValueChange: closureSelector(this, "genres", async (value) => {
            this.filters.genres = value;
            this.reloadForm();
          }),
        }),
        SelectRow("condition", {
          title: "Genres condition",
          layout: "list",
          items: GENRE_CONDITIONS,
          value: [this.filters.condition ?? ""],
          minItemCount: 1,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "condition", async (value) => {
            this.filters.condition = value[0];
            this.reloadForm();
          }),
        }),
        InputRow("author", {
          title: "Author",
          value: this.filters.author ?? "",
          onValueChange: closureSelector(this, "author", async (value) => {
            this.filters.author = value;
          }),
        }),
        InputRow("artist", {
          title: "Artist",
          value: this.filters.artist ?? "",
          onValueChange: closureSelector(this, "artist", async (value) => {
            this.filters.artist = value;
          }),
        }),
        InputRow("release", {
          title: "Year of Released",
          value: this.filters.release ?? "",
          onValueChange: closureSelector(this, "release", async (value) => {
            this.filters.release = value;
          }),
        }),
        SelectRow("adult", {
          title: "Adult content",
          layout: "list",
          items: ADULT_CONTENT_OPTIONS,
          value: [this.filters.adult ?? ""],
          minItemCount: 1,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "adult", async (value) => {
            this.filters.adult = value[0];
            this.reloadForm();
          }),
        }),
        SelectRow("statuses", {
          title: "Status",
          layout: "list",
          items: STATUSES,
          value: this.filters.statuses ?? [],
          minItemCount: 0,
          maxItemCount: STATUSES.length,
          onValueChange: closureSelector(this, "statuses", async (value) => {
            this.filters.statuses = value;
            this.reloadForm();
          }),
        }),
        ButtonRow("reset", {
          title: "Reset filters",
          onSelect: closureSelector(this, "reset", async () => {
            this.filters = {};
            this.reloadForm();
          }),
        }),
      ]),
    ];
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return this.filters;
  }
}
