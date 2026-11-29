import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const nominationsCss = readFileSync(new URL("../css/nominations.css", import.meta.url), "utf8");
const nominationCardsCss = readFileSync(
    new URL("../css/nominations-cards.css", import.meta.url),
    "utf8",
);
const nominationsComponent = readFileSync(
    new URL("../src/components/NominationsPage.vue", import.meta.url),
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

test("nomination descriptions appear only in the regular selection dialog", () => {
    const nominationDialog = nominationsComponent.match(
        /<section\s+ref="voteDialog"[\s\S]*?(?=\n\s*<div\s+id="vote-picker-overlay")/,
    )?.[0];
    const pickerDialog = nominationsComponent.match(
        /<section\s+ref="pickerDialog"[\s\S]*?<\/section>/,
    )?.[0];

    assert.ok(nominationDialog, "regular nomination dialog should exist");
    assert.ok(pickerDialog, "add-nominee dialog should exist");
    assert.match(
        nominationDialog,
        /:aria-describedby="activeNomination\?\.description\s*\?\s*['"]vote-vote-description['"]\s*:\s*undefined"/,
    );
    assert.match(
        nominationDialog,
        /v-if="activeNomination\?\.description"[\s\S]*?id="vote-vote-description"[\s\S]*?class="vote-dialog-description"[\s\S]*?activeNomination\?\.description/,
    );
    assert.doesNotMatch(pickerDialog, /vote-dialog-description/);
});
