/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 Lucifers Circle */

import {
  AdvancedSearchForm,
  closureSelector,
  Section,
  SelectRow,
  type FormSectionElement,
} from "@paperback/types";

import { FILTERS, type SearchMetadata } from "./models";

export class SearchForm extends AdvancedSearchForm {
  private filters: SearchMetadata;

  constructor(metadata: SearchMetadata | undefined) {
    super();
    this.filters = { ...metadata };
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section(
        "filters",
        FILTERS.map(({ id, title, items }) =>
          SelectRow(id, {
            title,
            layout: "list",
            items,
            value: [this.filters[id] ?? []].flat().filter(Boolean),
            minItemCount: 0,
            maxItemCount: id === "rating" ? 1 : items.length,
            onValueChange: closureSelector(this, id, async (value) => {
              this.filters[id] = value;
              this.reloadForm();
            }),
          }),
        ),
      ),
    ];
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return this.filters;
  }
}
