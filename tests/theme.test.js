import assert from "node:assert/strict";
import test from "node:test";
import {
    getStoredTheme,
    normalizeTheme,
    applyTheme,
    saveTheme,
    resolveTheme,
} from "../js/theme.js";

test("theme values normalize to light or dark", () => {
    assert.equal(normalizeTheme("dark"), "dark");
    assert.equal(normalizeTheme("light"), "light");
    assert.equal(normalizeTheme("invalid"), "light");
});

test("saved theme overrides defaults and invalid storage values are ignored", () => {
    assert.equal(getStoredTheme({ getItem: () => "dark" }), "dark");
    assert.equal(getStoredTheme({ getItem: () => "invalid" }), null);
    assert.equal(getStoredTheme({ getItem: () => null }), null);
});

test("saved theme overrides Telegram and system preferences after reload", () => {
    assert.equal(resolveTheme("dark", "light", false), "dark");
    assert.equal(resolveTheme("light", "dark", true), "light");
    assert.equal(resolveTheme(null, "dark", false), "dark");
    assert.equal(resolveTheme(null, null, true), "dark");
    assert.equal(resolveTheme(null, null, false), "light");
});

test("theme can be applied to a root object and saved", () => {
    const root = { dataset: {} };
    assert.equal(applyTheme("dark", root), "dark");
    assert.deepEqual(root.dataset, { colorScheme: "dark" });
    const values = {};
    const storage = {
        setItem: (key, value) => {
            values[key] = value;
        },
    };
    assert.equal(saveTheme("dark", storage), "dark");
    assert.equal(values["splitevents-color-scheme"], "dark");
});

test("event theme is a transient third scheme, not a stored user preference", () => {
    const root = { dataset: {} };
    assert.equal(applyTheme("event", root), "event");
    assert.deepEqual(root.dataset, { colorScheme: "event" });

    assert.equal(normalizeTheme("event"), "light");
    assert.equal(getStoredTheme({ getItem: () => "event" }), null);
});
