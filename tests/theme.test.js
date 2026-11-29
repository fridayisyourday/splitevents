import assert from "node:assert/strict";
import test from "node:test";
import {
    getStoredTheme,
    normalizeTheme,
    applyTheme,
    saveTheme,
    resolveTheme,
    getStoredEventTheme,
    saveEventTheme,
    clearEventTheme,
    resolvePageTheme,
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

test("event theme remains separate from the saved light and dark preference", () => {
    const root = { dataset: {} };
    assert.equal(applyTheme("event", root), "event");
    assert.deepEqual(root.dataset, { colorScheme: "event" });

    assert.equal(normalizeTheme("event"), "light");
    assert.equal(getStoredTheme({ getItem: () => "event" }), null);
});

test("event theme selection survives a reload through session storage", () => {
    const values = new Map();
    const storage = {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };

    assert.equal(getStoredEventTheme(storage), null);

    assert.equal(saveEventTheme(false, storage), false);
    assert.equal(getStoredEventTheme(storage), false);

    assert.equal(saveEventTheme(true, storage), true);
    assert.equal(getStoredEventTheme(storage), true);

    clearEventTheme(storage);
    assert.equal(getStoredEventTheme(storage), null);
});

test("event theme storage safely handles unavailable session storage", () => {
    const storage = {
        getItem: () => {
            throw new Error("Storage unavailable");
        },
        setItem: () => {
            throw new Error("Storage unavailable");
        },
        removeItem: () => {
            throw new Error("Storage unavailable");
        },
    };

    assert.equal(getStoredEventTheme(storage), null);
    assert.equal(saveEventTheme(true, storage), true);
    assert.doesNotThrow(() => clearEventTheme(storage));
});

test("Telegram theme updates preserve the active event page theme", () => {
    assert.equal(resolvePageTheme("nominations", "light", true, "light"), "event");
    assert.equal(resolvePageTheme("nominations", "dark", false, "event"), "dark");
    assert.equal(resolvePageTheme("nominations", "light", null, "event"), "event");
    assert.equal(resolvePageTheme("nominations", "dark", null, "dark"), "dark");
    assert.equal(resolvePageTheme("events", "light", true, "event"), "light");
});
