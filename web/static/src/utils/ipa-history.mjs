import { guessSourceKind, isGitHubKeyword } from "./source.mjs";

const limit = 20;

// Return the reusable input, or an empty string for unsuitable history entries.
export function historyValue(kind, input, explicit = false) {
  const value = input.trim();
  if (kind === "github" && isGitHubKeyword(value)) return value;

  const guessed = guessSourceKind(value);
  if (kind === "link" ? guessed === "github" : guessed !== kind) return "";
  try {
    const shorthand = kind === "github" && !/^https?:\/\//i.test(value);
    const url = new URL(shorthand ? "https://" + value : value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    // GitHub ignores query strings and fragments when resolving the repo.
    // Download and feed URLs may need those credentials, so saving is opt-in.
    if (kind === "github") return value.split(/[?#]/)[0];
    return explicit || (!url.search && !url.hash) ? value : "";
  } catch {
    return "";
  }
}

export function readHistory(kind) {
  try {
    const entries = JSON.parse(localStorage.getItem("atvloadly-history-" + kind));
    if (!Array.isArray(entries)) return [];
    return entries.filter((item) => typeof item === "string" && historyValue(kind, item, true)).slice(0, limit);
  } catch {
    return [];
  }
}

export function updateHistory(kind, value, remove = false) {
  const key = "atvloadly-history-" + kind;
  const entries = readHistory(kind).filter((item) => kind === "github"
    ? item.toLowerCase() !== value.toLowerCase() : item !== value);
  if (!remove) entries.unshift(value);
  entries.splice(limit);
  if (entries.length) localStorage.setItem(key, JSON.stringify(entries));
  else localStorage.removeItem(key);
  return entries;
}
