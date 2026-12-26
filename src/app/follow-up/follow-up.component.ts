import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { I18nService } from '../core/i18n/i18n.service';
import { FollowUp } from '../core/models/follow-up';
import { BalancePipe } from '../core/money';
import { FollowUpService } from '../core/services/follow-up.service';
import { EmptyStateComponent } from '../shared/empty-state.component';

/** Members to contact: memberships to renew and debts to collect. */
@Component({
  selector: 'app-follow-up',
  imports: [BalancePipe, EmptyStateComponent, RouterLink],
  templateUrl: './follow-up.component.html',
})
export class FollowUpComponent {
  readonly i18n = inject(I18nService);
  private readonly service = inject(FollowUpService);
  private request?: Subscription;

  readonly dayChoices = [7, 14, 30];
  readonly days = signal(7);
  readonly result = signal<FollowUp | null>(null);
  readonly error = signal('');
  readonly endingLists = computed(() => {
    const result = this.result();
    const t = this.i18n.texts();
    if (!result) return [];
    return [
      { id: 'expiring', title: t.endingSoon, empty: t.noneEnding, members: result.expiring },
      { id: 'expired', title: t.endedRecently, empty: t.noneEnded, members: result.expired },
    ];
  });

  constructor() {
    this.load();
  }

  setDays(days: number): void {
    this.days.set(days);
    this.load();
  }

  private load(): void {
    // A slow answer for an earlier choice must not replace a newer one.
    this.request?.unsubscribe();
    this.error.set('');
    this.request = this.service.get(this.days()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: unknown) => {
        this.result.set(null);
        this.error.set(this.i18n.error(error));
      },
    });
  }
}
