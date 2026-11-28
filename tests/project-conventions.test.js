import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

function collectFiles(directory) {
    return readdirSync(join(projectRoot, directory), { withFileTypes: true })
        .flatMap((entry) => {
            const path = join(directory, entry.name);
            return entry.isDirectory() ? collectFiles(path) : [path];
        });
}

test("local JavaScript and CSS assets rely on Vite fingerprinting", () => {
    const sourceFiles = [
        "index.html",
        ...collectFiles("js"),
        ...collectFiles("src")
    ];

    for (const path of sourceFiles) {
        const content = readFileSync(join(projectRoot, path), "utf8");
        assert.doesNotMatch(
            content,
            /\.(?:m?js|css)\?v=/,
            path + " must not contain a manual cache-busting query"
        );
    }
});

test("EditorConfig defines the repository's text and indentation defaults", () => {
    const config = readFileSync(join(projectRoot, ".editorconfig"), "utf8");
    assert.match(config, /^root = true$/m);
    assert.match(config, /^charset = utf-8$/m);
    assert.match(config, /^end_of_line = lf$/m);
    assert.match(config, /^indent_size = 4$/m);
    assert.match(config, /^\[\*\.\{json,yml,yaml\}\]$/m);
});
