import assert from "node:assert/strict";
import test from "node:test";
import { historyValue, readHistory, updateHistory } from "../src/utils/ipa-history.mjs";
import { isGitHubKeyword, releaseRepository } from "../src/utils/source.mjs";

test("separates GitHub search terms, repository URLs and release shortcuts", () => {
  for (const value of ["TV player", "视频", "RetroArch"]) assert.ok(isGitHubKeyword(value));
  for (const value of ["", " ", "owner/repo", "github.com/owner/repo", "https://example.org", "a.ipa", "app?token=abc"]) {
    assert.equal(isGitHubKeyword(value), false, value);
  }
  for (const path of ["download/v1/file.ipa", "latest/download/file.TIPA?token=abc"]) {
    assert.equal(releaseRepository("https://github.com/org/app/releases/" + path), "org/app");
    assert.equal(releaseRepository("https://another.example/org/app/releases/" + path), "");
  }
});

test("automatic history skips credential-bearing URLs and never saves repositories as IPAs", () => {
  assert.ok(historyValue("link", "https://example.org/app.ipa"));
  assert.ok(historyValue("link", "http://localhost:8080/app.tipa"));
  for (const url of ["javascript:void(0)", "https://user:pass@host/file.ipa", "https://github.com/org/app"]) {
    assert.equal(historyValue("link", url, true), "");
  }
  const signed = "https://example.org/app.ipa?signature=abc";
  assert.equal(historyValue("link", signed), "");
  assert.ok(historyValue("link", signed, true));
  assert.equal(historyValue("link", "https://example.org/app.ipa#secret"), "");
});

test("history persists, moves reused items first, caps at 20, and removes individual entries", () => {
  const db = new Map();
  globalThis.localStorage = {
    getItem: (key) => db.get(key),
    setItem: (key, value) => db.set(key, value),
    removeItem: (key) => db.delete(key),
  };
  const link = (n) => `https://example.org/${n}.ipa`;
  try {
    for (let n = 0; n <= 20; n++) updateHistory("link", link(n));
    updateHistory("link", link(5));
    updateHistory("github", "org/app");
    updateHistory("github", "Org/App");
    assert.deepEqual(readHistory("github"), ["Org/App"]);
    assert.equal(readHistory("link").length, 20);
    assert.equal(readHistory("link")[0], link(5));
    assert.ok(!readHistory("link").includes(link(0)));
    updateHistory("link", link(5), true);
    assert.ok(!readHistory("link").includes(link(5)));
    db.set("atvloadly-history-link", "invalid");
    assert.deepEqual(readHistory("link"), []);
  } finally {
    delete globalThis.localStorage;
  }
});

test("source history accepts keywords, repository names, GitHub links and AltStore feeds", () => {
  for (const value of ["音乐播放器", "tv player", "owner/player", "github.com/owner/player", "https://github.com/owner/player/releases"]) {
    assert.equal(historyValue("github", " " + value + " "), value);
  }
  assert.equal(historyValue("github", "https://github.com/org/repo?tab=readme#top"), "https://github.com/org/repo");
  assert.equal(historyValue("github", "https://user:pass@github.com/org/repo"), "");
  assert.equal(historyValue("altstore", "https://example.org/feed.json"), "https://example.org/feed.json");
  assert.equal(historyValue("altstore", "owner/player"), "");
  const privateFeed = "https://example.org/feed.json?key=secret";
  assert.equal(historyValue("altstore", privateFeed), "");
  assert.equal(historyValue("altstore", privateFeed, true), privateFeed);
});
