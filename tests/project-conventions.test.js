import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));

function collectFiles(directory) {
    return readdirSync(join(projectRoot, directory), { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        return entry.isDirectory() ? collectFiles(path) : [path];
    });
}

test("local JavaScript and CSS assets rely on Vite fingerprinting", () => {
    const sourceFiles = ["index.html", ...collectFiles("js"), ...collectFiles("src")];

    for (const path of sourceFiles) {
        const content = readFileSync(join(projectRoot, path), "utf8");
        assert.doesNotMatch(
            content,
            /\.(?:m?js|css)\?v=/,
            path + " must not contain a manual cache-busting query",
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

test("formatting and static analysis are enforced by the repository workflow", () => {
    const packageJson = JSON.parse(readFileSync(join(projectRoot, "package.json"), "utf8"));
    const lockfile = JSON.parse(readFileSync(join(projectRoot, "package-lock.json"), "utf8"));
    const prettier = JSON.parse(readFileSync(join(projectRoot, ".prettierrc.json"), "utf8"));
    const eslint = readFileSync(join(projectRoot, "eslint.config.js"), "utf8");
    const stylelint = readFileSync(join(projectRoot, "stylelint.config.js"), "utf8");
    const workflow = readFileSync(join(projectRoot, ".github/workflows/quality.yml"), "utf8");

    assert.equal(packageJson.scripts.format, "prettier --write .");
    assert.equal(packageJson.scripts["format:check"], "prettier --check .");
    assert.equal(packageJson.scripts["lint:js"], "eslint . --max-warnings=0");
    assert.equal(packageJson.scripts["lint:css"], 'stylelint "css/**/*.css"');
    assert.ok(lockfile.packages["node_modules/prettier"]);
    assert.ok(prettier.plugins.includes("prettier-plugin-sql"));
    assert.match(eslint, /"no-unused-vars":\s*\[/);
    assert.match(eslint, /"error"/);
    assert.match(stylelint, /stylelint-config-recommended/);

    for (const command of [
        "npm ci",
        "npm run format:check",
        "npm run lint",
        "npm test",
        "npm run build",
    ]) {
        assert.ok(workflow.includes(command), "CI must run " + command);
    }
});

test("SVG sprite contains no unused or missing icon symbols", () => {
    const vueFiles = collectFiles("src").filter((path) => path.endsWith(".vue"));
    const app = readFileSync(join(projectRoot, "src/App.vue"), "utf8");
    const header = readFileSync(join(projectRoot, "src/components/AppHeader.vue"), "utf8");
    const source = vueFiles.map((path) => readFileSync(join(projectRoot, path), "utf8")).join("\n");

    const defined = new Set(
        Array.from(app.matchAll(/<symbol id="(icon-[a-z0-9-]+)"/g), (match) => match[1]),
    );
    const referenced = new Set(
        Array.from(source.matchAll(/#(icon-[a-z0-9-]+)/g), (match) => match[1]),
    );
    const dynamicNavigationIcons = new Set(
        Array.from(header.matchAll(/icon:\s*"([a-z0-9-]+)"/g), (match) => "icon-" + match[1]),
    );

    for (const icon of referenced) {
        assert.ok(defined.has(icon), icon + " must have an SVG sprite definition");
    }
    for (const icon of dynamicNavigationIcons) {
        assert.ok(defined.has(icon), icon + " must have an SVG sprite definition");
    }
    for (const icon of defined) {
        assert.ok(
            referenced.has(icon) || dynamicNavigationIcons.has(icon),
            icon + " is defined but never used",
        );
    }
});

test("nominations component does not expose an unused parent API", () => {
    const component = readFileSync(join(projectRoot, "src/components/NominationsPage.vue"), "utf8");

    assert.doesNotMatch(component, /defineExpose\s*\(/);
});

test("design tokens load before component styles and the shared design layer loads last", () => {
    const html = readFileSync(join(projectRoot, "index.html"), "utf8");
    const stylesheets = Array.from(
        html.matchAll(/<link\\s+rel="stylesheet"\\s+href="\\.\\/(css\\/[^"]+)"/g),
        (match) => match[1],
    );

    assert.equal(stylesheets[0], "css/tokens.css");
    assert.equal(stylesheets.at(-1), "css/design-system.css");
    assert.ok(
        stylesheets.indexOf("css/tokens.css") < stylesheets.indexOf("css/base.css"),
        "design tokens must load before base styles",
    );
    assert.ok(
        stylesheets.indexOf("css/notifications.css") < stylesheets.indexOf("css/design-system.css"),
        "the shared design layer must follow component styles",
    );

    const tokenFiles = collectFiles("css");
    for (const path of tokenFiles) {
        if (path === "css/tokens.css") continue;
        const content = readFileSync(join(projectRoot, path), "utf8");
        assert.doesNotMatch(
            content,
            /^\\s*--app-[\\w-]+\\s*:/m,
            path + " must consume app tokens, not redefine global tokens",
        );
    }
});
