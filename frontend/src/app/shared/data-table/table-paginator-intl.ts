import { Injectable, effect, inject } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

import { I18nService } from '../../core/i18n/i18n.service';

/** The paginator's texts, which follow the language of the app. */
@Injectable()
export class TablePaginatorIntl extends MatPaginatorIntl {
  private readonly i18n = inject(I18nService);

  constructor() {
    super();
    effect(() => {
      const t = this.i18n.texts();
      this.itemsPerPageLabel = t.table.rowsPerPage;
      this.previousPageLabel = t.previous;
      this.nextPageLabel = t.next;
      this.changes.next();
    });
  }

  override getRangeLabel = (page: number, size: number, total: number): string => {
    const from = total ? page * size + 1 : 0;
    return this.i18n.texts().table.range(from, Math.min((page + 1) * size, total), total);
  };
}
