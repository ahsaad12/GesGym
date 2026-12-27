import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { Component, computed, inject, input, output } from '@angular/core';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';

import { I18nService } from '@core/i18n/i18n.service';

/** The columns that a table is grouped by. Column headers can be dragged into it. */
@Component({
  selector: 'app-group-bar',
  imports: [CdkDrag, CdkDropList, MatMenu, MatMenuItem, MatMenuTrigger],
  template: `
    @let t = i18n.texts().table;
    <ul
      cdkDropList
      cdkDropListOrientation="mixed"
      [attr.aria-label]="t.groupBy"
      (cdkDropListDropped)="drop($event)"
    >
      @for (id of grouping(); track id) {
        <li cdkDrag [cdkDragData]="id">
          {{ labelOf(id) }}
          <button
            type="button"
            class="remove"
            [attr.aria-label]="t.removeGroup + ' ' + labelOf(id)"
            (click)="remove(id)"
          >
            ×
          </button>
        </li>
      } @empty {
        <li class="hint">{{ t.groupHint }}</li>
      }
    </ul>

    <!-- Dragging needs a pointer, so there is a menu for the keyboard. -->
    <button
      type="button"
      class="secondary add"
      [matMenuTriggerFor]="menu"
      [disabled]="!available().length"
    >
      {{ t.addGroup }}
    </button>
    <mat-menu #menu="matMenu">
      @for (column of available(); track column.id) {
        <button
          mat-menu-item
          type="button"
          (click)="groupingChange.emit([...grouping(), column.id])"
        >
          {{ column.label }}
        </button>
      }
    </mat-menu>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin: 0 1rem 1rem;
      padding: 0.4rem 0.4rem 0.4rem 0.75rem;
      border: 1px dashed var(--field-line);
      border-radius: var(--radius);
    }

    :host-context([dir='rtl']) {
      padding: 0.4rem 0.75rem 0.4rem 0.4rem;
    }

    ul {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      min-height: 2.25rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li:not(.hint) {
      display: flex;
      align-items: center;
      padding-inline-start: 0.75rem;
      border-radius: 99px;
      background: #b5eef3;
      cursor: grab;
    }

    .hint {
      font-size: 0.9rem;
      color: var(--muted);
    }

    .remove {
      --edge: none;
      --fill: transparent;
      --fill-hover: rgb(20 33 61 / 12%);

      width: 2rem;
      height: 2rem;
      padding: 0;
      border-radius: 99px;
      color: inherit;
    }

    .add {
      padding: 0.3rem 0.7rem;
      font-size: 0.875rem;
    }

    @media (max-width: 37.4rem) {
      :host {
        margin-inline: 0;
        background: #fff;
      }
    }
  `,
})
export class GroupBarComponent {
  readonly i18n = inject(I18nService);
  readonly columns = input.required<{ id: string; label: string }[]>();
  readonly grouping = input.required<string[]>();
  readonly groupingChange = output<string[]>();

  readonly available = computed(() =>
    this.columns().filter(({ id }) => !this.grouping().includes(id)),
  );

  labelOf(id: string): string {
    return this.columns().find((column) => column.id === id)?.label ?? id;
  }

  remove(id: string): void {
    this.groupingChange.emit(this.grouping().filter((other) => other !== id));
  }

  /** A column dragged in from the header, or a group dragged to another place. */
  drop({ item, currentIndex }: CdkDragDrop<unknown, unknown, string>): void {
    const next = this.grouping().filter((id) => id !== item.data);
    next.splice(currentIndex, 0, item.data);
    this.groupingChange.emit(next);
  }
}
