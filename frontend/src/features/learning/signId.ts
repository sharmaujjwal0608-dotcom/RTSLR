/**
 * The id of a sign, without the sign list.
 *
 * content.ts holds every sign in both languages. A page that only needs the
 * address of a sign (the home page) imports this file, so it does not download
 * the list. content.ts takes the rule from here, so there is one copy.
 */
import type { CategoryId } from "./content";

export const SIGN_LANGUAGE = "ISL";

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Same rule as `sign_id_for` in backend/app/db/seed.py. */
export function signIdFor(category: CategoryId, en: string): string {
  return `${SIGN_LANGUAGE.toLowerCase()}-${category}-${slug(en)}`;
}
