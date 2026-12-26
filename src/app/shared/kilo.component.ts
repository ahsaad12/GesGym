import { Component, DestroyRef, NgZone, computed, effect, inject, input, signal } from '@angular/core';

export type KiloMood = 'ready' | 'lifting' | 'dropped' | 'asleep' | 'proud';

/** How high the bar is in each mood: 0 hangs from the hands, 1 is overhead. */
const heights: Record<KiloMood, number> = {
  ready: 0,
  lifting: 1,
  proud: 1,
  dropped: -0.09,
  asleep: -0.09,
};

/** From the hands outwards, in the colors of competition plates. */
const plateStyles = [
  { radius: 30, color: '#ff4d5e' },
  { radius: 29, color: '#2f6bff' },
  { radius: 25, color: '#ffb020' },
  { radius: 21, color: '#2fb765' },
  { radius: 17, color: '#ffffff' },
  { radius: 13, color: '#14213d' },
];
export const MAX_PLATES = plateStyles.length;

/** Kilo, the kettlebell who lifts. Decorative, so hidden from screen readers. */
@Component({
  selector: 'app-kilo',
  templateUrl: './kilo.component.svg',
  styleUrl: './kilo.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class KiloComponent {
  readonly mood = input<KiloMood>('ready');
  readonly plates = input(3);

  /** Current height of the bar, which springs towards the height of the mood. */
  private readonly lift = signal(0);
  private velocity = 0;
  private frame = 0;

  readonly barY = computed(() => 236 - 158 * this.lift());
  /** A loaded bar sags at both ends while it is in the air. */
  readonly sag = computed(() => Math.max(0, this.lift()) * this.plates() * 2.2);
  readonly bar = computed(() => {
    const y = this.barY();
    const end = y + this.sag();
    return `M6 ${end} Q84 ${y} 160 ${y} T314 ${end}`;
  });
  readonly leftArm = computed(() => this.arm(-1));
  readonly rightArm = computed(() => this.arm(1));
  readonly loaded = computed(() =>
    plateStyles.slice(0, Math.max(0, this.plates())).map((plate, index) => ({
      ...plate,
      offset: 92 + index * 10,
      y: this.barY() + this.sag() * (0.45 + index * 0.1),
    })),
  );

  constructor() {
    const zone = inject(NgZone);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    effect(() => {
      const target = heights[this.mood()];
      cancelAnimationFrame(this.frame);
      if (still) this.lift.set(target);
      else zone.runOutsideAngular(() => this.springTo(target));
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }

  private springTo(target: number): void {
    let last = performance.now();
    const step = (now: number) => {
      const seconds = Math.min(0.032, Math.max(0, now - last) / 1000);
      last = now;
      let lift = this.lift();
      this.velocity += ((target - lift) * 130 - this.velocity * 11) * seconds;
      lift += this.velocity * seconds;
      // The floor is hard: a falling bar bounces off it.
      if (lift < heights.dropped) {
        lift = heights.dropped;
        this.velocity *= -0.45;
      }
      if (Math.abs(target - lift) < 0.002 && Math.abs(this.velocity) < 0.02) {
        this.velocity = 0;
        this.lift.set(target);
        return;
      }
      this.lift.set(lift);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** A curve from the shoulder to the hand; the elbow straightens overhead. */
  private arm(side: -1 | 1): string {
    const resting = this.mood() === 'dropped' || this.mood() === 'asleep';
    const handY = resting ? 226 : this.barY();
    const bend = 104 - 16 * Math.max(0, this.lift());
    const x = (offset: number) => 160 + side * offset;
    return `M${x(52)} 188 Q${x(bend)} ${(188 + handY) / 2} ${x(76)} ${handY}`;
  }
}
