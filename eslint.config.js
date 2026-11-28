import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier/flat";
import globals from "globals";
import pluginVue from "eslint-plugin-vue";

const sharedRules = {
    "no-console": "off",
    "no-unused-vars": [
        "error",
        {
            args: "after-used",
            argsIgnorePattern: "^_",
            caughtErrors: "none",
            varsIgnorePattern: "^_",
        },
    ],
};

export default [
    {
        ignores: ["dist/**", "node_modules/**", ".wrangler/**", "coverage/**"],
    },
    js.configs.recommended,
    ...pluginVue.configs["flat/recommended"],
    {
        files: ["js/**/*.js", "src/**/*.js", "src/**/*.vue"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: globals.browser,
        },
        rules: sharedRules,
    },
    {
        files: ["worker/**/*.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: {
                ...globals.browser,
                ...globals.serviceworker,
            },
        },
        rules: sharedRules,
    },
    {
        files: [
            "tests/**/*.js",
            "scripts/**/*.mjs",
            "vite.config.js",
            "eslint.config.js",
            "stylelint.config.js",
        ],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: globals.node,
        },
        rules: sharedRules,
    },
    eslintConfigPrettier,
];
