export interface SettingsInput {
  name: string;
  /** A new logo. Null keeps the one there is, unless `removeLogo` is set. */
  logo: File | null;
  removeLogo: boolean;
}

/** The same limits as in SettingRequest.php. */
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const LOGO_MAX_BYTES = 1024 * 1024;
export const NAME_MAX_LENGTH = 40;
