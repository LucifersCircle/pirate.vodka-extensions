/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  AdvancedSearchForm,
  ButtonRow,
  closureSelector,
  Section,
  SelectRow,
  type FormSectionElement,
  type Tag,
} from "@paperback/types";

import { STATUSES, type SearchMetadata } from "./models";

export class SearchForm extends AdvancedSearchForm {
  private genres: string[];
  private status: string;

  constructor(
    metadata: SearchMetadata | undefined,
    private tags: Tag[],
  ) {
    super();
    this.genres = metadata?.genres ?? [];
    this.status = metadata?.status ?? "";
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section("filters", [
        SelectRow("genres", {
          title: "Genres & Tags",
          layout: "list",
          items: this.tags,
          value: this.tags.filter((tag) => this.genres.includes(tag.title)).map((tag) => tag.id),
          minItemCount: 0,
          maxItemCount: this.tags.length,
          onValueChange: closureSelector(this, "genres", async (value: string[]) => {
            this.genres = this.tags.filter((tag) => value.includes(tag.id)).map((tag) => tag.title);
            this.reloadForm();
          }),
        }),
        SelectRow("status", {
          title: "Status",
          layout: "list",
          items: STATUSES,
          value: [this.status || "all"],
          minItemCount: 1,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "status", async (value: string[]) => {
            this.status = value[0] && value[0] !== "all" ? value[0] : "";
            this.reloadForm();
          }),
        }),
        ButtonRow("reset", {
          title: "Reset Filters",
          onSelect: closureSelector(this, "reset", async () => {
            this.genres = [];
            this.status = "";
            this.reloadForm();
          }),
        }),
      ]),
    ];
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return { genres: this.genres, status: this.status };
  }
}
