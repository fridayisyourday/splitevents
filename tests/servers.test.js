import assert from "node:assert/strict";
import test from "node:test";
import { SERVERS } from "../js/servers/data.js";
import {
    IMAGEKIT_ENDPOINT_ID,
    IMAGEKIT_LIBRARY_ROOT,
    IMAGEKIT_TRANSFORMATIONS,
} from "../js/media.js";

const IMAGEKIT_BASE =
    "https://ik.imagekit.io/" + IMAGEKIT_ENDPOINT_ID + "/" + IMAGEKIT_LIBRARY_ROOT;

test("TECHNOCRACY server is listed with the supplied metadata", () => {
    assert.equal(SERVERS.length, 1);
    assert.equal(SERVERS[0].id, "technocracy");
    assert.equal(SERVERS[0].name, "TECHNOCRACY");
    assert.equal(SERVERS[0].description, "сервер Minecraft");
    assert.equal(SERVERS[0].address, "26.135.106.225:4444");
    assert.equal(SERVERS[0].loader, "neoforge");
    assert.equal(SERVERS[0].version, "21.1");
    assert.equal(
        SERVERS[0].modpackUrl,
        "https://drive.google.com/drive/folders/1YmdjPFOAKPpo0AKIUSurRo5AMLkzZPdX?hl=ru&sort=13&direction=a",
    );
});

test("server entries have unique ids and use the expected ImageKit artwork paths", () => {
    const ids = SERVERS.map((server) => server.id);
    assert.equal(new Set(ids).size, ids.length);

    for (const server of SERVERS) {
        assert.ok(server.name);
        assert.ok(server.address);
        const bannerUrl = new URL(server.banner);
        assert.equal(
            bannerUrl.origin + bannerUrl.pathname,
            IMAGEKIT_BASE + "/servers/" + server.id + "/banner.webp",
        );
        assert.equal(
            bannerUrl.searchParams.get("tr"),
            IMAGEKIT_TRANSFORMATIONS.serverBanner,
        );

        assert.deepEqual(
            server.gallery.map((imageUrl, index) => {
                const url = new URL(imageUrl);
                assert.equal(
                    url.origin + url.pathname,
                    IMAGEKIT_BASE +
                        "/servers/" +
                        server.id +
                        "/gallery-0" +
                        (index + 1) +
                        ".webp",
                );
                return url.searchParams.get("tr");
            }),
            Array(3).fill(IMAGEKIT_TRANSFORMATIONS.serverGallery),
        );
        assert.equal(Object.hasOwn(server, "logo"), false);
    }
});
