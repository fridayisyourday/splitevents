import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path) {
    return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

test("primary containers use the shared responsive inset token", () => {
    const tokens = read("css/tokens.css");
    assert.match(tokens, /--app-container-padding:\s*16px;/);
    assert.match(
        tokens,
        /@media \(max-width: 640px\)[\s\S]*?:root\s*\{\s*--app-container-padding:\s*14px;/,
    );

    const sharedRules = [
        [
            "css/events.css",
            /\.event-card-content\s*\{[^}]*padding:\s*var\(--app-container-padding\)/s,
        ],
        ["css/friends.css", /\.friend-card\s*\{[^}]*padding:\s*var\(--app-container-padding\)/s],
        [
            "css/profile.css",
            /\.profile-details\s*\{[^}]*padding:\s*66px var\(--app-container-padding\) var\(--app-container-padding\)/s,
        ],
        [
            "css/servers.css",
            /\.server-details-panel-surface\s*\{[^}]*padding:\s*var\(--app-container-padding\)/s,
        ],
        [
            "css/nominations.css",
            /\.vote-dialog\s*\{[^}]*padding:\s*var\(--app-container-padding\)/s,
        ],
        [
            "css/nominations-cards.css",
            /\.vote-nomination-content\s*\{[^}]*padding:[^;]*var\(--app-container-padding\)/s,
        ],
    ];

    for (const [path, pattern] of sharedRules) {
        assert.match(read(path), pattern, `${path} should use the shared container padding token`);
    }
});

test("server card button has equal horizontal and bottom inset", () => {
    const servers = read("css/servers.css").replace(/\s+/g, " ");
    assert.match(
        servers,
        /grid-template-rows:\s*minmax\(0, 1fr\) calc\(\s*var\(--app-control-height\) \+ var\(--app-container-padding\) \+ var\(--app-container-padding\)\s*\)/,
    );
    assert.match(
        servers,
        /\.server-card-footer\s*\{[^}]*align-items:\s*flex-end;[^}]*padding:\s*0 var\(--app-container-padding\) var\(--app-container-padding\)/s,
    );
    assert.match(
        servers,
        /\.server-card-content\s*\{[^}]*position:\s*relative;[^}]*grid-row:\s*1;[^}]*padding:\s*0 var\(--app-container-padding\)/s,
    );
});

test("all stylesheets are linked without manual cache keys", () => {
    const html = read("index.html");
    const stylesheets = html.split("\n").filter((line) => line.includes('<link rel="stylesheet"'));

    assert.equal(stylesheets.length, 17);
    for (const stylesheet of stylesheets) {
        assert.ok(stylesheet.includes(".css"));
        assert.ok(!stylesheet.includes("?v="));
    }
});
test("all content gaps use the shared semantic spacing scale", () => {
    const tokens = read("css/tokens.css");
    for (const [token, value] of [
        ["--app-content-gap-tight", "--app-space-1"],
        ["--app-content-gap", "--app-space-2"],
        ["--app-content-gap-relaxed", "--app-space-3"],
        ["--app-content-gap-group", "--app-space-4"],
        ["--app-container-gap", "--app-space-6"],
    ]) {
        assert.match(tokens, new RegExp(token + ":\\s*var\\(" + value + "\\)"));
    }

    const sharedGaps = [
        ["css/events.css", /\.event-card-content\s*\{[^}]*gap:\s*var\(--app-content-gap\)/s],
        [
            "css/servers.css",
            /\.server-card-details\s*\{[^}]*gap:\s*var\(--app-content-gap-tight\)/s,
        ],
        ["css/profile.css", /\.profile-name-row\s*\{[^}]*gap:\s*var\(--app-content-gap\)/s],
        ["css/friends.css", /\.friend-card\s*\{[^}]*gap:\s*var\(--app-content-gap-relaxed\)/s],
        ["css/nominations.css", /\.vote-candidate-card\s*\{[^}]*gap:\s*var\(--app-content-gap\)/s],
        ["css/components.css", /\.ui-button\s*\{[^}]*gap:\s*var\(--app-content-gap\)/s],
    ];
    for (const [path, pattern] of sharedGaps) {
        assert.match(read(path), pattern, path + " should use the shared semantic gap scale");
    }
});

test("SQUASH hero content uses the shared responsive bottom inset", () => {
    const squash = read("css/squash.css");
    assert.match(
        squash,
        /\.squash-hero-content\s*\{[^}]*bottom:\s*var\(--app-container-padding\)/s,
    );

    const mobileContent = squash.match(
        /@media \(max-width: 640px\)[\s\S]*?\.squash-hero-content\s*\{([^}]*)\}/,
    );
    assert.ok(mobileContent, "mobile hero content rule should exist");
    assert.doesNotMatch(mobileContent[1], /\bbottom\s*:/);
});
