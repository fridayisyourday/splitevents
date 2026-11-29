import assert from "node:assert/strict";
import test from "node:test";
import {
    IMAGEKIT_ENDPOINT_ID,
    IMAGEKIT_LIBRARY_ROOT,
    IMAGEKIT_FOLDERS,
    IMAGEKIT_TRANSFORMATIONS,
    getImageKitAssetUrl,
    getSafeImageKitUrl,
    getEventCoverUrl,
    getNomineeAvatarUrl,
    getPartnerLogoUrl,
    getNominationArtworkUrl,
    getServerBannerUrl,
    getServerGalleryImageUrl,
} from "../js/media.js";
import { getSafeProfileImageUrl } from "../js/pages/profile-presentation.js";

const IMAGEKIT_BASE = "https://ik.imagekit.io/firdayywh/splitevents";

test("uses one configured ImageKit endpoint and library root for all media", () => {
    assert.equal(IMAGEKIT_ENDPOINT_ID, "firdayywh");
    assert.equal(IMAGEKIT_LIBRARY_ROOT, "splitevents");
    assert.deepEqual(IMAGEKIT_FOLDERS, {
        profile: "profile",
        servers: "servers",
        events: "events",
        nominees: "nominees",
        nominations: "nominations",
        partners: "partners",
    });
});

test("accepts ImageKit Upload API URLs for profile avatar and banner", () => {
    const avatarUrl = IMAGEKIT_BASE + "/profile/avatar-123.webp?updatedAt=1795814309498";
    const bannerUrl = IMAGEKIT_BASE + "/profile/banner-456.jpg";

    assert.equal(
        new URL(getSafeProfileImageUrl(avatarUrl, "avatar")).searchParams.get("tr"),
        IMAGEKIT_TRANSFORMATIONS.profileAvatar,
    );
    assert.equal(
        new URL(getSafeProfileImageUrl(bannerUrl, "banner")).searchParams.get("tr"),
        IMAGEKIT_TRANSFORMATIONS.profileBanner,
    );
    assert.equal(getSafeImageKitUrl(avatarUrl, IMAGEKIT_FOLDERS.profile), avatarUrl);
    assert.equal(getSafeImageKitUrl(bannerUrl, IMAGEKIT_FOLDERS.profile), bannerUrl);
});

test("builds ImageKit paths with optimized delivery transformations", () => {
    const cases = [
        {
            value: getEventCoverUrl("squash-award-2026"),
            pathname: "/events/squash-award-2026/cover.webp",
            transformation: IMAGEKIT_TRANSFORMATIONS.eventCover,
        },
        {
            value: getPartnerLogoUrl("partner-id"),
            pathname: "/partners/partner-id.webp",
            transformation: IMAGEKIT_TRANSFORMATIONS.partnerLogo,
        },
        {
            value: getNomineeAvatarUrl("fridayisyourday"),
            pathname: "/nominees/fridayisyourday.webp",
            transformation: IMAGEKIT_TRANSFORMATIONS.nomineeAvatar,
        },
        {
            value: getNominationArtworkUrl("pumpkin-king"),
            pathname: "/nominations/pumpkin-king.webp",
            transformation: IMAGEKIT_TRANSFORMATIONS.nominationArtwork,
        },
        {
            value: getServerBannerUrl("technocracy"),
            pathname: "/servers/technocracy/banner.webp",
            transformation: IMAGEKIT_TRANSFORMATIONS.serverBanner,
        },
        {
            value: getServerGalleryImageUrl("technocracy", "gallery-01.webp"),
            pathname: "/servers/technocracy/gallery-01.webp",
            transformation: IMAGEKIT_TRANSFORMATIONS.serverGallery,
        },
    ];

    for (const item of cases) {
        const url = new URL(item.value);
        assert.equal(url.origin + url.pathname, IMAGEKIT_BASE + item.pathname);
        assert.equal(url.searchParams.get("tr"), item.transformation);
    }
});

test("partner logo paths accept only normalized safe partner IDs", () => {
    assert.equal(
        getPartnerLogoUrl("partner-id").includes("/partners/partner-id.webp"),
        true,
    );
    assert.equal(getPartnerLogoUrl("../outside"), "");
});

test("builds a dedicated ImageKit path for each nomination artwork", () => {
    for (const id of [
        "pumpkin-king",
        "pumpkin-queen",
        "duo-of-the-year",
        "drip-of-the-year",
        "nextgen",
        "nerd",
        "geek",
        "gamer",
        "creator",
        "gnil",
        "mit",
        "mem",
        "mog",
    ]) {
        assert.equal(
            getNominationArtworkUrl(id),
            IMAGEKIT_BASE + "/nominations/" + id + ".webp",
        );
    }
    assert.equal(getNominationArtworkUrl("../outside"), "");
});

test("validates every managed media folder through the same URL validator", () => {
    for (const folder of Object.values(IMAGEKIT_FOLDERS)) {
        const url = IMAGEKIT_BASE + "/" + folder + "/asset.webp";
        assert.equal(getSafeImageKitUrl(url, folder), url);
    }
});

test("rejects foreign endpoints, wrong roots, folders and protocols", () => {
    assert.equal(
        getSafeImageKitUrl("https://ik.imagekit.io/splitevents/splitevents/profile/avatar.webp"),
        "",
    );
    assert.equal(
        getSafeImageKitUrl(
            "https://ik.imagekit.io/another-endpoint/splitevents/profile/avatar.webp",
        ),
        "",
    );
    assert.equal(
        getSafeImageKitUrl("https://ik.imagekit.io/firdayywh/other-root/profile/avatar.webp"),
        "",
    );
    assert.equal(
        getSafeImageKitUrl("https://ik.imagekit.io/firdayywh/splitevents/unknown/avatar.webp"),
        "",
    );
    assert.equal(
        getSafeImageKitUrl("http://ik.imagekit.io/firdayywh/splitevents/profile/avatar.webp"),
        "",
    );
    assert.equal(
        getSafeImageKitUrl("https://example.com/firdayywh/splitevents/profile/avatar.webp"),
        "",
    );
});

test("rejects malformed, missing, and unsafe asset paths", () => {
    assert.equal(getImageKitAssetUrl("../outside.webp"), "");
    assert.equal(getImageKitAssetUrl("unknown/outside.webp"), "");
    assert.equal(getImageKitAssetUrl("servers/../banner.webp"), "");
    assert.equal(getServerGalleryImageUrl("technocracy", "banner.webp"), "");
    assert.equal(getServerBannerUrl("../technocracy"), "");
    assert.equal(getSafeImageKitUrl(""), "");
    assert.equal(getSafeImageKitUrl(null), "");
    assert.equal(getSafeImageKitUrl(undefined), "");
    assert.equal(getSafeProfileImageUrl("not a URL"), "");
    assert.equal(getSafeImageKitUrl(IMAGEKIT_BASE + "/profile/%2e%2e/avatar.webp"), "");
});
