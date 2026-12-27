/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  AdvancedSearchForm,
  closureSelector,
  Section,
  SelectRow,
  TriStateSelectRow,
  type FormSectionElement,
  type Tag,
} from "@paperback/types";

import { STATUS_OPTIONS, TYPE_OPTIONS, type SearchMetadata } from "./models";

export class SearchForm extends AdvancedSearchForm {
  private metadata: SearchMetadata;
  private genres: Tag[];

  constructor(metadata: SearchMetadata | undefined, genres: Tag[]) {
    super();
    this.metadata = { ...metadata };
    this.genres = genres;
  }

  override getSections(): FormSectionElement<unknown>[] {
    if (this.metadata.tag || this.metadata.collection) return [];

    return [
      Section("filters", [
        SelectRow("status", {
          title: "Status",
          layout: "list",
          value: this.metadata.status ? [this.metadata.status] : [],
          items: STATUS_OPTIONS,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "status", async (value) => {
            this.metadata.status = value[0];
            this.reloadForm();
          }),
        }),
        SelectRow("type", {
          title: "Type",
          layout: "list",
          value: this.metadata.type ? [this.metadata.type] : [],
          items: TYPE_OPTIONS,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "type", async (value) => {
            this.metadata.type = value[0];
            this.reloadForm();
          }),
        }),
        TriStateSelectRow("genres", {
          title: "Genres",
          layout: "flow",
          value: this.metadata.genres ?? {},
          items: this.genres,
          allowExclusion: true,
          allowEmptySelection: true,
          onValueChange: closureSelector(this, "genres", async (value) => {
            this.metadata.genres = value;
            this.reloadForm();
          }),
        }),
      ]),
    ];
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return this.metadata;
  }
}
