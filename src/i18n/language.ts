/** Which language a visitor gets. @see docs/i18n.md */
import { createIsomorphicFn, createServerFn } from "@tanstack/react-start";
import { getCookie, getRequestHeader, setCookie } from "@tanstack/react-start/server";
import { isLanguage, preferredLanguage, type Language } from "./preferred";

export { isLanguage, type Language };

const COOKIE = "language";
const ONE_YEAR = 60 * 60 * 24 * 365;

/** The browser follows the server, so that both render the same texts. */
export const detectLanguage = createIsomorphicFn()
  .server((): Language => {
    const saved = getCookie(COOKIE);
    return isLanguage(saved) ? saved : preferredLanguage(getRequestHeader("accept-language"));
  })
  .client((): Language => {
    const { lang } = document.documentElement;
    return isLanguage(lang) ? lang : "sv";
  });

/** Saved by the server, because Safari forgets cookies set by scripts after a week. */
export const saveLanguageFn = createServerFn({ method: "POST" })
  .validator((language: Language) => {
    if (!isLanguage(language)) throw new Error("Unknown language");
    return language;
  })
  .handler(async ({ data }) => {
    setCookie(COOKIE, data, { path: "/", maxAge: ONE_YEAR, sameSite: "lax", httpOnly: true });
  });
