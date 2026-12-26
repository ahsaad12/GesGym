/** How the API sends one thing, or a short list. */
export interface Data<T> {
  data: T;
}

/** How the API sends one page of a long list. */
export interface Page<T> {
  data: T[];
  /** `total` counts the matches on all pages. */
  meta: { total: number };
}

/** The body of a refused request. */
export interface ApiError {
  message: string;
  /** Names a rule of the gym, such as "overpaid". */
  code?: string;
  params?: Record<string, string | number>;
  /** Laravel's messages for each input field, already in the user's language. */
  errors?: Record<string, string[]>;
}

export type Params = Record<string, string | number>;
