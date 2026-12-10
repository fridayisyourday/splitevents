import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const themeTokens = readFileSync(new URL("../css/tokens.css", import.meta.url), "utf8");
const nominationsCss = readFileSync(new URL("../css/nominations.css", import.meta.url), "utf8");
const squashCss = readFileSync(new URL("../css/squash.css", import.meta.url), "utf8");
const nominationsPickerCss = readFileSync(
    new URL("../css/nominations-picker.css", import.meta.url),
    "utf8",
);
const nominationCardsCss = readFileSync(
    new URL("../css/nominations-cards.css", import.meta.url),
    "utf8",
);
const nominationsComponent = readFileSync(
    new URL("../src/components/NominationsPage.vue", import.meta.url),
    "utf8",
);
const appHeaderComponent = readFileSync(
    new URL("../src/components/AppHeader.vue", import.meta.url),
    "utf8",
);
const designSystemCss = readFileSync(new URL("../css/design-system.css", import.meta.url), "utf8");
const nominationCardComponent = readFileSync(
    new URL("../src/components/NominationCard.vue", import.meta.url),
    "utf8",
);

test("SQUASH hero selects the responsive ImageKit event cover", () => {
    assert.match(nominationsComponent, /getEventCoverUrl/);
    assert.match(nominationsComponent, /getEventMobileCoverUrl/);
    assert.match(nominationsComponent, /squash-award-2026/);
    assert.match(nominationsComponent, /class="squash-hero-picture"/);
    assert.match(nominationsComponent, /media="\(max-width: 640px\)"/);
    assert.match(squashCss, /\.squash-hero-picture[\s\S]*?position: absolute/);
    assert.match(squashCss, /\.squash-hero-image[\s\S]*?object-fit: cover/);
});

test("individual nominations include the circular add-nominee card", () => {
    assert.match(nominationsComponent, /return \[\.\.\.people, \{ type: "add-card" \}]/);
    assert.match(nominationsComponent, /class="vote-add-symbol vote-add-symbol--round"/);
    assert.match(nominationsComponent, /"добавить номинанта"/);
});

test("nomination card artwork is loaded from the shared ImageKit media module", () => {
    assert.match(nominationCardComponent, /getNominationArtworkUrl/);
    assert.match(nominationCardComponent, /getSafeImageKitUrl/);
    assert.match(nominationCardComponent, /IMAGEKIT_FOLDERS\.nominations/);
    assert.match(nominationCardComponent, /v-else-if="artworkUrl && !artworkFailed"/);
    assert.match(nominationCardComponent, /@error="markArtworkFailed"/);
});

test("nomination dialogs use a taller frame within the available Telegram viewport", () => {
    const dialogFrame = nominationsPickerCss.match(
        /\n\.vote-dialog--nomination,\n\.vote-picker-overlay \.vote-dialog \{([\s\S]*?)\n\}/,
    )?.[1];

    assert.ok(dialogFrame, "nomination dialog frame should exist");

    const expectedHeight = "min(460px, calc(var(--tg-viewport-stable-height, 100dvh) - 32px))";

    for (const dimension of ["height", "min-height", "max-height"]) {
        assert.ok(
            dialogFrame.includes(dimension + ": " + expectedHeight + ";"),
            dimension + " should respect the 460px frame and Telegram viewport",
        );
    }
});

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
    assert.match(nominationDialog, /:aria-describedby="voteDescriptionId"/);
    assert.ok(nominationsComponent.includes("const voteDescriptionId = computed("));
    assert.match(
        nominationDialog,
        /v-if="activeNomination\?\.description"[\s\S]*?id="vote-vote-description"[\s\S]*?class="vote-dialog-description"[\s\S]*?activeNomination\?\.description/,
    );
    assert.doesNotMatch(pickerDialog, /vote-dialog-description/);
});

test("event theme uses only the three pie palette colors", () => {
    const eventTheme = themeTokens.match(
        /:root\[data-color-scheme="event"\]\s*\{([\s\S]*?)\n\}/,
    )?.[1];

    assert.ok(eventTheme, "event theme tokens should exist");
    assert.match(eventTheme, /--squash-palette-cocoa:\s*#2a1b12;/);
    assert.match(eventTheme, /--squash-palette-cream:\s*#f6e5c4;/);
    assert.match(eventTheme, /--squash-palette-pumpkin:\s*#efa13c;/);
    assert.match(eventTheme, /--app-button-primary-background:\s*var\(--squash-palette-pumpkin\);/);
    assert.match(eventTheme, /--app-button-secondary-background:\s*var\(--squash-palette-cocoa\);/);
    assert.match(eventTheme, /--app-button-secondary-color:\s*var\(--squash-palette-cream\);/);
    assert.match(
        eventTheme,
        /--app-background:\s*var\(--squash-palette-cocoa\);\s*--app-card-background:\s*var\(--squash-palette-cocoa\);/,
    );
});

test("event theme toggle stays secondary and reuses the Events menu icon", () => {
    const themeToggle = appHeaderComponent.match(
        /<button(?=[^>]*id="event-theme-toggle")[^>]*>[\s\S]*?<\/button>/,
    )?.[0];

    assert.ok(themeToggle, "event theme toggle should exist");
    assert.match(themeToggle, /ui-button--secondary/);
    assert.match(themeToggle, /<use href="#icon-ticket"><\/use>/);
    assert.match(
        appHeaderComponent,
        /page: "events", id: "events-nav-button", label: "События", icon: "ticket"/,
    );
    assert.doesNotMatch(designSystemCss, /\.event-theme-button\[aria-pressed="true"\]/);
});

test("event theme toggle is inside the menu, before the regular theme switch", () => {
    const pageHeader = appHeaderComponent.match(/<header[\s\S]*?<\/header>/)?.[0];
    const menuActions = appHeaderComponent.match(
        /<div class="menu-panel-actions">([\s\S]*?)<\/div>/,
    )?.[1];
    const themeToggle = menuActions?.match(
        /<button(?=[^>]*id="event-theme-toggle")[^>]*>[\s\S]*?<\/button>/,
    )?.[0];

    assert.ok(pageHeader, "page header should exist");
    assert.ok(menuActions, "menu actions should exist");
    assert.ok(themeToggle, "event theme toggle should exist in the menu actions");
    assert.doesNotMatch(pageHeader, /event-theme-toggle/);
    assert.match(themeToggle, /v-if="activePage === 'nominations'"/);
    assert.ok(
        menuActions.indexOf('id="event-theme-toggle"') <
            menuActions.indexOf('id="menu-theme-toggle"'),
        "event theme toggle should appear to the left of the regular theme switch",
    );
});
