import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const profileCss = readFileSync(new URL("../css/profile.css", import.meta.url), "utf8");
const serversCss = readFileSync(new URL("../css/servers.css", import.meta.url), "utf8");
const designSystemCss = readFileSync(
    new URL("../css/design-system.css", import.meta.url),
    "utf8",
);
const tokensCss = readFileSync(new URL("../css/tokens.css", import.meta.url), "utf8");
const serversPage = readFileSync(
    new URL("../src/components/ServersPage.vue", import.meta.url),
    "utf8",
);
const designSystemDoc = readFileSync(
    new URL("../docs/design-system.md", import.meta.url),
    "utf8",
);

function readRule(source, selector) {
    const escaped = selector.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    const match = source.match(new RegExp("^[ \\t]*" + escaped + "\\s*\\{([^}]*)\\}", "m"));

    assert.ok(match, "expected CSS rule: " + selector);
    return match[1];
}

function countRules(source, selector) {
    const escaped = selector.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    return Array.from(source.matchAll(new RegExp("^[ \\t]*" + escaped + "\\s*\\{", "gm"))).length;
}

test("server detail badges use one complete descendant rule", () => {
    assert.equal(countRules(serversCss, ".server-details-grid > .menu-item-badge"), 0);
    assert.equal(countRules(serversCss, ".server-details-grid .menu-item-badge"), 1);

    const rule = readRule(serversCss, ".server-details-grid .menu-item-badge");
    for (const declaration of [
        "display: flex",
        "box-sizing: border-box",
        "justify-content: center",
        "width: 100%",
        "min-width: 0",
        "text-align: center",
        "white-space: nowrap",
        "overflow: hidden",
        "text-overflow: ellipsis",
    ]) {
        assert.ok(rule.includes(declaration), "badge rule must retain " + declaration);
    }
});

test("server detail panels do not repeat unchanged mobile dimensions", () => {
    assert.equal(countRules(serversCss, ".server-details-panel"), 1);
    assert.equal(countRules(serversCss, ".server-details-panel-surface"), 1);
    assert.equal(countRules(serversCss, ".server-details-grid"), 1);

    const mobile = serversCss.match(
        /@media \(max-width: 640px\) \{([\s\S]*?)\n\}\n\n@media \(prefers-reduced-motion:/,
    );
    assert.ok(mobile, "expected the mobile server stylesheet layer");
    assert.doesNotMatch(mobile[1], /\.server-details-panel(?:-surface)?\s*\{/);
    assert.doesNotMatch(mobile[1], /\.server-details-grid\s*\{/);
});

test("mobile server rules contain only values that differ from their base rules", () => {
    const mobile = serversCss.match(
        /@media \(max-width: 640px\) \{([\s\S]*?)\n\}\n\n@media \(prefers-reduced-motion:/,
    );
    assert.ok(mobile);

    const content = readRule(mobile[1], ".server-card-content");
    assert.deepEqual(
        content
            .split(";")
            .map((value) => value.trim())
            .filter(Boolean),
        ["gap: 0"],
    );

    const details = readRule(mobile[1], ".server-card-details");
    assert.deepEqual(
        details
            .split(";")
            .map((value) => value.trim())
            .filter(Boolean),
        ["gap: var(--app-space-1-5)"],
    );

    assert.equal(countRules(serversCss, ".server-entry--expanded .server-card-content"), 1);
});

test("profile breakpoints and reduced-motion upload timings remain explicit", () => {
    const mobile = profileCss.match(/@media \(max-width: 480px\) \{([\s\S]*?)\n\}/);
    assert.ok(mobile);
    assert.match(mobile[1], /height: var\(--app-profile-cover-height-mobile\)/);
    assert.match(mobile[1], /left: 16px/);
    assert.match(mobile[1], /width: var\(--app-profile-avatar-size-mobile\)/);
    assert.match(
        mobile[1],
        /padding: 60px var\(--app-container-padding\) var\(--app-container-padding\)/,
    );

    const reducedMotion = profileCss.match(
        /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/,
    );
    assert.ok(reducedMotion);
    assert.match(reducedMotion[1], /transition-duration: 80ms/);
    assert.match(reducedMotion[1], /animation-duration: 1600ms/);
});

test("TECHNOCRACY modpack download uses the primary button color treatment", () => {
    assert.match(
        serversPage,
        /class="menu-item-badge menu-item-badge--primary"\s*>загрузить/,
    );

    const primaryBadge = readRule(designSystemCss, ".menu-item-badge--primary");
    assert.ok(primaryBadge.includes("background: var(--app-button-primary-background)"));
    assert.ok(primaryBadge.includes("color: var(--app-button-primary-color)"));
});

test("card outlines and profile avatar rings share the documented four-pixel width", () => {
    assert.match(tokensCss, /--app-white-outline-width: 4px/);
    assert.match(tokensCss, /--app-card-outline-width: var\(--app-white-outline-width\)/);
    assert.match(tokensCss, /--app-media-ring-width: var\(--app-white-outline-width\)/);
    assert.match(
        profileCss,
        /border: var\(--app-media-ring-width\) solid var\(--app-card-background\)/,
    );
    assert.match(serversCss, /border: var\(--app-card-outline\)/);
    assert.match(
        designSystemDoc,
        /общего видимого контура карточки и кольца аватара — \*\*4 px\*\*/,
    );
});
