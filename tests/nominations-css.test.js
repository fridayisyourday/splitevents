import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const nominationsCss = readFileSync(new URL("../css/nominations.css", import.meta.url), "utf8");
const nominationCardsCss = readFileSync(
    new URL("../css/nominations-cards.css", import.meta.url),
    "utf8",
);

test("nomination artwork and avatar styles reuse shared base declarations", () => {
    assert.match(
        nominationsCss,
        /\.vote-nomination-logo,\s*\.vote-logo-placeholder,\s*\.vote-duo-logo\s*\{[^}]*display:\s*flex/s,
    );
    assert.doesNotMatch(nominationsCss, /^\.vote-duo-logo\s*\{\s*display:\s*flex;\s*\}$/m);

    assert.match(
        nominationsCss,
        /\.vote-avatar,\s*\.vote-avatar-placeholder,\s*\.vote-image-avatar,\s*\.vote-image-placeholder\s*\{[^}]*font-size:\s*var\(--app-font-size-large\)/s,
    );
    assert.doesNotMatch(
        nominationsCss,
        /^\.vote-image-avatar,\s*\.vote-image-placeholder\s*\{\s*font-size:\s*var\(--app-font-size-large\);\s*\}/m,
    );
});

test("featured nomination titles use one shared font-size declaration", () => {
    assert.match(
        nominationsCss,
        /^\.vote-nomination-title\s*\{[^}]*font-size:\s*var\(--app-font-size-large\)/ms,
    );
    assert.doesNotMatch(
        nominationsCss,
        /^\.vote-nomination-card--featured \.vote-nomination-title\s*\{/m,
    );
});

test("duo artwork parts have one full-bleed card rule", () => {
    const selector = /^\.vote-nomination-card \.vote-duo-logo-part\s*\{/gm;

    assert.equal(Array.from(nominationCardsCss.matchAll(selector)).length, 1);
});
