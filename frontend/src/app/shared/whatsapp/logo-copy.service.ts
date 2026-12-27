import { DOCUMENT, Injectable, computed, inject } from '@angular/core';

import { BrandStore } from '@core/brand/brand.store';

const MAX_SIZE = 800;
const TIMEOUT_MS = 2000;

/**
 * Copies the logo of the gym, to paste it into a WhatsApp message: links to WhatsApp can
 * only carry text.
 */
@Injectable({ providedIn: 'root' })
export class LogoCopyService {
  private readonly document = inject(DOCUMENT);
  private readonly logo = inject(BrandStore).logo;
  // Browsers offer this only on HTTPS and on this computer.
  private readonly clipboard = this.document.defaultView?.navigator.clipboard;

  readonly available = computed(
    () => !!this.logo() && !!this.clipboard?.write && typeof ClipboardItem !== 'undefined',
  );

  /** Call it directly in the click, or the browser refuses. Tells whether it worked. */
  async copy(): Promise<boolean> {
    const url = this.logo();
    if (!url || !this.available()) return false;
    try {
      const copying = this.clipboard!.write([new ClipboardItem({ 'image/png': this.toPng(url) })]);
      const tooSlow = new Promise<never>((_, reject) => setTimeout(reject, TIMEOUT_MS));
      await Promise.race([copying, tooSlow]);
      return true;
    } catch {
      return false;
    }
  }

  /** Browsers copy only PNG. White behind it, because WhatsApp can turn transparency black. */
  private async toPng(url: string): Promise<Blob> {
    const image = this.document.createElement('img');
    image.src = url;
    await image.decode();

    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, MAX_SIZE / Math.max(naturalWidth, naturalHeight));
    const canvas = this.document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(naturalHeight * scale));
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image')))),
    );
  }
}
