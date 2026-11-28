import assert from "node:assert/strict";
import test from "node:test";
import { getProfileDisplayName, getProfileUsername } from "../js/pages/profile-presentation.js";

test("profile display names are trimmed and have a safe fallback", () => {
    assert.equal(getProfileDisplayName({ display_name: "  Friday  " }), "Friday");
    assert.equal(getProfileDisplayName({ display_name: "" }), "пользователь");
    assert.equal(getProfileDisplayName({ display_name: "   " }), "пользователь");
    assert.equal(getProfileDisplayName({ display_name: 42 }), "пользователь");
    assert.equal(getProfileDisplayName(null), "пользователь");
});

test("profile usernames are trimmed, normalized and have a safe fallback", () => {
    assert.equal(getProfileUsername({ username: "friday" }), "@friday");
    assert.equal(getProfileUsername({ username: "  @friday  " }), "@friday");
    assert.equal(getProfileUsername({ username: "@@friday" }), "@@friday");
    assert.equal(getProfileUsername({ username: "" }), "тег не указан");
    assert.equal(getProfileUsername({ username: 42 }), "тег не указан");
    assert.equal(getProfileUsername(undefined), "тег не указан");
});
