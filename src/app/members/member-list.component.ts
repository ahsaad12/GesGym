import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, catchError, debounce, of, switchMap, timer } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { MemberPage } from '../core/models/member';
import { BalancePipe } from '../core/money';
import { MemberService } from '../core/services/member.service';
import { EmptyStateComponent } from '../shared/empty-state.component';

@Component({
  selector: 'app-member-list',
  imports: [BalancePipe, EmptyStateComponent, RouterLink],
  templateUrl: './member-list.component.html',
})
export class MemberListComponent {
  readonly i18n = inject(I18nService);
  private readonly members = inject(MemberService);
  private readonly requests = new Subject<{ delay: number }>();

  readonly search = signal('');
  readonly page = signal(1);
  readonly result = signal<MemberPage | null>(null);
  readonly error = signal('');
  readonly pageCount = computed(() => {
    const result = this.result();
    return result ? Math.max(1, Math.ceil(result.total / result.page_size)) : 1;
  });

  constructor() {
    this.requests
      .pipe(
        debounce(({ delay }) => timer(delay)),
        // Drops the answer to an older search if a newer one was started.
        switchMap(() =>
          this.members.list(this.search(), this.page()).pipe(
            catchError((error: unknown) => {
              this.error.set(this.i18n.error(error));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if (!result) return;
        this.error.set('');
        this.result.set(result);
      });
    this.requests.next({ delay: 0 });
  }

  onSearch(text: string): void {
    this.search.set(text);
    this.page.set(1);
    this.requests.next({ delay: 250 });
  }

  goTo(page: number): void {
    this.page.set(page);
    this.requests.next({ delay: 0 });
  }
}
