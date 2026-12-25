/** The key that gets a person's suggestions reviewed. @see docs/suggestions.md */

const STORAGE_KEY = "suggestionKey";

/** Saves a key from an address like /#key=…, and takes it out of the address bar. */
function rememberFromAddress(): void {
  const key = new URLSearchParams(window.location.hash.slice(1)).get("key");
  if (!key) return;
  try {
    localStorage.setItem(STORAGE_KEY, key);
  } catch (error) {
    console.error("Could not save the key:", error);
  }
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, "", pathname + search);
}

// On load, before the router and the analytics read the address
if (typeof window !== "undefined") rememberFromAddress();

export function getSuggestionKey(): string | undefined {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? undefined;
  } catch {
    return undefined; // Storage can be blocked
  }
}
