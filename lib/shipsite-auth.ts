/** Readable session hint. Cookie access lives here so page code never touches document.cookie. */

const HINT_COOKIE = "shipsite_session_hint";

export function readSessionHint(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim().startsWith(`${HINT_COOKIE}=`));
}

export function clearSessionHint(): void {
  try {
    document.cookie = `${HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  } catch {
    /* no cookie access */
  }
}
