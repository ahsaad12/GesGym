import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatChip, MatChipRemove, MatChipSet } from '@angular/material/chips';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';

import { I18nService } from '../../core/i18n/i18n.service';

/** Shows the columns a table is grouped by. Columns are dropped here or added from a menu. */
@Component({
  selector: 'app-group-bar',
  imports: [
    CdkDrag,
    CdkDropList,
    MatChip,
    MatChipRemove,
    MatChipSet,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.texts().table;
    <mat-chip-set
      cdkDropList
      cdkDropListOrientation="mixed"
      [attr.aria-label]="t.groupBy"
      (cdkDropListDropped)="drop($event)"
    >
      @for (id of grouping(); track id) {
        <mat-chip cdkDrag [cdkDragData]="id" (removed)="remove(id)">
          {{ labelOf(id) }}
          <button matChipRemove [attr.aria-label]="t.removeGroup(labelOf(id))">×</button>
        </mat-chip>
      } @empty {
        <span class="hint">{{ canDrag() ? t.groupHint : t.groupBy }}</span>
      }
    </mat-chip-set>

    <!-- Dragging needs a pointer, so keyboard users add groups from this menu. -->
    <button
      type="button"
      class="secondary"
      [matMenuTriggerFor]="menu"
      [disabled]="available().length === 0"
    >
      {{ t.addGroup }}
    </button>
    <mat-menu #menu="matMenu">
      @for (column of available(); track column.id) {
        <button mat-menu-item type="button" (click)="add(column.id)">{{ column.label }}</button>
      }
    </mat-menu>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.75rem;
      border: 2px dashed #8794a6;
      border-radius: 1rem;
    }

    mat-chip-set {
      --mdc-chip-container-height: 2.25rem;

      flex: 1;
      min-height: 2.5rem;
    }

    mat-chip {
      cursor: grab;
    }

    .hint {
      align-self: center;
      margin-inline-start: 0.5rem;
    }
  `,
})
export class GroupBarComponent {
  readonly i18n = inject(I18nService);

  readonly columns = input.required<{ id: string; label: string }[]>();
  readonly grouping = input.required<string[]>();
  /** False when there are no column headers to drag from. */
  readonly canDrag = input(true);
  readonly groupingChange = output<string[]>();

  readonly available = computed(() =>
    this.columns().filter((column) => !this.grouping().includes(column.id)),
  );

  labelOf(id: string): string {
    return this.columns().find((column) => column.id === id)?.label ?? id;
  }

  add(id: string): void {
    this.groupingChange.emit([...this.grouping(), id]);
  }

  remove(id: string): void {
    this.groupingChange.emit(this.grouping().filter((other) => other !== id));
  }

  /** Handles a column dragged in from the header, and a chip dragged to a new place. */
  drop(event: CdkDragDrop<unknown, unknown, string>): void {
    const id = event.item.data;
    const next = this.grouping().filter((other) => other !== id);
    next.splice(event.currentIndex, 0, id);
    this.groupingChange.emit(next);
  }
}
