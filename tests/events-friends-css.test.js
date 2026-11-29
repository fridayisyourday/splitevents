import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const eventsCss = readFileSync(new URL("../css/events.css", import.meta.url), "utf8");
const friendsCss = readFileSync(new URL("../css/friends.css", import.meta.url), "utf8");
const squashCss = readFileSync(new URL("../css/squash.css", import.meta.url), "utf8");

function readRule(source, selector) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = source.match(new RegExp("^[ \\t]*" + escaped + "\\s*\\{([^}]*)\\}", "m"));

    assert.ok(match, "expected CSS rule: " + selector);
    return match[1];
}

function readMedia(source, query) {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = source.match(
        new RegExp("@media \\(" + escaped + "\\) \\{([\\s\\S]*?)\\n\\}", "m"),
    );

    assert.ok(match, "expected media query: " + query);
    return match[1];
}

function declarations(rule) {
    return rule
        .split(";")
        .map((declaration) => declaration.trim())
        .filter(Boolean);
}

test("event mobile layout keeps only values that differ from the base card", () => {
    const baseCard = readRule(eventsCss, ".event-card");
    const mobile = readMedia(eventsCss, "max-width: 640px");
    const mobileCard = readRule(mobile, ".event-card");
    const baseContent = readRule(eventsCss, ".event-card-content");
    const mobileContent = readRule(mobile, ".event-card-content");

    assert.match(baseCard, /height: auto/);
    assert.deepEqual(declarations(mobileCard), ["min-height: 300px"]);
    assert.match(baseContent, /padding: var\(--app-container-padding\)/);
    assert.deepEqual(declarations(mobileContent), [
        "flex-basis: 58%",
        "width: 58%",
        "min-height: 300px",
        "gap: var(--app-space-2-5)",
    ]);
});

test("event mobile actions and unchanged metadata rules reuse their base styles", () => {
    const mobile = readMedia(eventsCss, "max-width: 640px");

    for (const selector of [
        ".event-card-actions",
        ".event-card-action",
        ".event-card-meta-separator",
        ".event-countdown-part",
    ]) {
        assert.doesNotMatch(
            mobile,
            new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{"),
            selector + " should not repeat unchanged base declarations",
        );
    }

    assert.deepEqual(declarations(readRule(mobile, ".event-card-countdown")), [
        "gap: var(--app-space-1)",
    ]);
});

test("compact event breakpoint retains its distinct spacing values", () => {
    const compact = readMedia(eventsCss, "max-width: 380px");

    assert.deepEqual(declarations(readRule(compact, ".event-card-content")), [
        "gap: var(--app-space-2)",
    ]);
    assert.deepEqual(declarations(readRule(compact, ".event-card-meta")), [
        "column-gap: var(--app-space-1)",
    ]);
    assert.deepEqual(declarations(readRule(compact, ".event-card-countdown")), [
        "gap: var(--app-space-0-5)",
    ]);
});

test("friends responsive dimensions remain different from the base card", () => {
    const baseCard = readRule(friendsCss, ".friend-card");
    const mobile = readMedia(friendsCss, "max-width: 480px");
    const mobileCard = readRule(mobile, ".friend-card");
    const mobileAvatar = readRule(mobile, ".friend-card-avatar");

    assert.match(baseCard, /min-height: 84px/);
    assert.match(baseCard, /gap: var\(--app-content-gap-relaxed\)/);
    assert.deepEqual(declarations(mobileCard), ["min-height: 78px", "gap: var(--app-space-3)"]);
    assert.deepEqual(declarations(mobileAvatar), [
        "flex-basis: 52px",
        "width: 52px",
        "height: 52px",
    ]);
});

test("friends reduced-motion overrides remain explicit", () => {
    const reducedMotion = readMedia(friendsCss, "prefers-reduced-motion: reduce");

    assert.match(readRule(reducedMotion, ".friend-card"), /transition: none/);
    assert.match(readRule(reducedMotion, ".friends-loading-spinner"), /animation-duration: 1600ms/);
    assert.match(readRule(reducedMotion, ".friend-card-avatar-image"), /transition: none/);
});

test("SQUASH partner logos reuse the existing circular placeholders", () => {
    const placeholder = readRule(squashCss, ".squash-partner-placeholder");
    const logo = readRule(squashCss, ".squash-partner-logo");

    assert.match(placeholder, /border-radius: 50%/);
    assert.match(logo, /object-fit: contain/);
    assert.match(logo, /object-position: center/);
});
