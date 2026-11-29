import assert from "node:assert/strict";
import test from "node:test";
import {
    getProfileDisplayName,
    getProfileUsername,
    getSafeProfileImageUrl,
} from "../js/pages/profile-presentation.js";
import { IMAGEKIT_TRANSFORMATIONS } from "../js/media.js";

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

test("profile images request a type-specific optimized ImageKit delivery URL", () => {
    const avatar = getSafeProfileImageUrl(
        "https://ik.imagekit.io/firdayywh/splitevents/profile/avatar-123.webp",
        "avatar",
    );
    const banner = getSafeProfileImageUrl(
        "https://ik.imagekit.io/firdayywh/splitevents/profile/banner-456.webp",
        "banner",
    );

    assert.equal(new URL(avatar).searchParams.get("tr"), IMAGEKIT_TRANSFORMATIONS.profileAvatar);
    assert.equal(new URL(banner).searchParams.get("tr"), IMAGEKIT_TRANSFORMATIONS.profileBanner);
});
