import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import * as helpers from "../src/utils/source.mjs";

function picker(api, kind = 'github') {
  const source = readFileSync(new URL("../src/components/SourcePicker.vue", import.meta.url), "utf8");
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/^import[\s\S]*?;\s*/gm, "")
    .replace("export default", "globalThis.component =");
  const context = vm.createContext({ api, ...helpers });
  vm.runInContext(script, context);
  const component = context.component;
  const history = [];
  const state = {
    ...component.data(), ...component.methods, kind, deviceClass: "AppleTV",
    $refs: { sourceHistory: { remember(repo) { history.push(repo); } } },
  };
  for (const name of ["keyword", "selectedBuild", "selection"]) {
    Object.defineProperty(state, name, { get: component.computed[name] });
  }
  return { state, history };
}

test("searches by keyword, keeps the list on a miss, then selects the suggested device build", async () => {
  const repos = [{ full_name: "org/a" }, { full_name: "org/b" }];
  const { state, history } = picker({
    async searchGitHub(query) {
      assert.equal(query, "tv player");
      return { data: repos };
    },
    async previewSource(params) {
      assert.equal(params.device_class, "AppleTV");
      assert.equal(params.prerelease, false);
      if (params.url === "org/a") throw new Error("no matching IPA");
      return { data: { kind: "github", url: params.url, suggested_id: "2",
        builds: [{ id: "1", name: "ios.ipa" }, { id: "2", name: "tvOS.ipa", filter: "tvOS" }] } };
    },
  });
  state.url = " tv player ";
  await state.fetchPreview();
  assert.equal(state.repositories, repos);
  assert.equal(state.selection, null);
  state.pickRepository("org/a");
  await new Promise(setImmediate);
  assert.equal(state.lookupError.message, "no matching IPA");
  assert.equal(state.repositories, repos);
  state.pickRepository("org/b");
  await new Promise(setImmediate);
  assert.equal(state.selection.url, "org/b");
  assert.equal(state.selection.build.id, "2");
  assert.equal(state.selection.filter, "tvOS");
  assert.deepEqual(history, ["tv player", "org/a", "org/b"]);
});

test("editing input invalidates stale searches and previews", async () => {
  const { state, history } = picker({
    async searchGitHub() { return { data: [{ full_name: "org/old" }] }; },
    async previewSource() { return { data: { kind: "github", url: "org/old", builds: [] } }; },
  });
  state.url = "old";
  const search = state.fetchPreview();
  state.clearPreview();
  await search;
  assert.equal(state.repositories, null);
  state.pickRepository("org/old");
  state.clearPreview();
  await new Promise(setImmediate);
  assert.equal(state.preview, null);
  assert.deepEqual(history, ["old", "org/old"]);
});

test("reusing history repeats the right request even when previous lookups failed", async () => {
  const calls = [];
  const { state, history } = picker({
    async searchGitHub(query) {
      calls.push(query);
      throw new Error("request failed");
    },
    async previewSource({ kind, url }) {
      calls.push([kind, url]);
      throw new Error("request failed");
    },
  });
  const repo = "https://github.com/org/player";
  const feed = "https://example.org/feed.json";
  await state.pickSource("播放器");
  state.pickSource(repo);
  await new Promise(setImmediate);
  const forwarded = [];
  state.$emit = (...args) => forwarded.push(args);
  state.pickSource(feed);
  assert.deepEqual(forwarded, [["open-source", "altstore", feed]]);
  const alt = picker({
    async previewSource({ kind, url }) {
      calls.push([kind, url]);
      throw new Error("request failed");
    },
  }, "altstore");
  alt.state.pickSource(feed);
  await new Promise(setImmediate);
  assert.deepEqual(calls, ["播放器", ["github", repo], ["altstore", feed]]);
  assert.deepEqual(history, ["播放器", repo]);
  assert.deepEqual(alt.history, [feed]);
});
