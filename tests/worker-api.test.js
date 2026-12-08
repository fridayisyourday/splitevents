import assert from "node:assert/strict";
import test from "node:test";
import worker, {
    verifyTelegramInitData,
    PROFILE_MEDIA_PRE_TRANSFORMATIONS,
} from "../worker/index.js";
import { uploadProfileImage } from "../js/api.js";

const BOT_TOKEN = "123456789:split-events-test-token";
const ALLOWED_ORIGIN = "https://fridayisyourday.github.io";
const USER = {
    id: 123456789,
    first_name: "Test",
    last_name: "User",
    username: "test_user",
};

async function createInitData(user = USER, authDate = Math.floor(Date.now() / 1000)) {
    const params = new URLSearchParams({
        auth_date: String(authDate),
        query_id: "AAE-test-query",
        user: JSON.stringify(user),
    });

    const entries = [...params.entries()].sort(([left], [right]) =>
        left < right ? -1 : left > right ? 1 : 0,
    );
    const dataCheckString = entries.map(([key, value]) => key + "=" + value).join("\n");
    const encoder = new TextEncoder();
    const secretKey = await crypto.subtle.importKey(
        "raw",
        encoder.encode("WebAppData"),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const secret = await crypto.subtle.sign("HMAC", secretKey, encoder.encode(BOT_TOKEN));
    const hmacKey = await crypto.subtle.importKey(
        "raw",
        secret,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const digest = await crypto.subtle.sign("HMAC", hmacKey, encoder.encode(dataCheckString));
    const hash = [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");

    params.set("hash", hash);
    return params.toString();
}

function createProfileDatabase(profile) {
    const calls = [];

    return {
        calls,
        prepare(sql) {
            const statement = {
                values: [],
                bind(...values) {
                    this.values = values;
                    calls.push({ sql, values });
                    return this;
                },
                async run() {
                    return { success: true };
                },
                async first() {
                    return profile;
                },
            };
            return statement;
        },
    };
}

test("verifies Telegram initData and enforces its expiration window", async () => {
    const now = Math.floor(Date.now() / 1000);
    const validData = await createInitData(USER, now);
    const expiredData = await createInitData(USER, now - 86_401);

    assert.deepEqual(await verifyTelegramInitData(validData, BOT_TOKEN), {
        user: USER,
        reason: null,
    });
    assert.deepEqual(await verifyTelegramInitData(expiredData, BOT_TOKEN), {
        user: null,
        reason: "auth_data_expired",
    });
});

test("rejects malformed Telegram hashes before attempting authentication", async () => {
    const result = await verifyTelegramInitData("auth_date=1795814309&hash=invalid", BOT_TOKEN);

    assert.equal(result.user, null);
    assert.equal(result.reason, "invalid_hash_format");
});

test("bounds /api/me request bodies even when Content-Length is absent", async () => {
    const body = new URLSearchParams({
        init_data: "x".repeat(33 * 1024),
    });
    const request = new Request("https://split-api.test/api/me", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
    });

    const response = await worker.fetch(request, {
        BOT_TOKEN,
        DB: {
            prepare() {
                throw new Error("Database must not be queried for an oversized request.");
            },
        },
    });

    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { error: "request_too_large" });
});

test("requires an exact URL-encoded content type for authenticated directory requests", async () => {
    const request = new Request("https://split-api.test/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded-evil" },
        body: "init_data=unused",
    });

    const response = await worker.fetch(request, {
        BOT_TOKEN,
        DB: {
            prepare() {
                throw new Error("Database must not be queried for an invalid content type.");
            },
        },
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "invalid_request" });
});

test("bounds multipart media bodies by actual bytes before parsing form data", async () => {
    const request = new Request("https://split-api.test/api/profile/media", {
        method: "POST",
        headers: { "Content-Type": "multipart/form-data; boundary=----test-boundary" },
        body: new Uint8Array(6 * 1024 * 1024 + 1),
    });

    const response = await worker.fetch(request, {
        BOT_TOKEN,
        IMAGEKIT_PRIVATE_KEY: "test-private-key",
    });

    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { error: "image_too_large" });
});

test("uses signed Telegram identity for /api/me instead of client-supplied identity fields", async () => {
    const initData = await createInitData();
    const expectedProfile = {
        telegram_id: String(USER.id),
        username: USER.username,
        first_name: USER.first_name,
        last_name: USER.last_name,
        display_name: "Verified name",
    };
    const database = createProfileDatabase(expectedProfile);
    const body = new URLSearchParams({
        init_data: initData,
        display_name: "Verified name",
        telegram_id: "999999999",
    });
    const request = new Request("https://split-api.test/api/me", {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Origin: ALLOWED_ORIGIN,
        },
        body,
    });

    const response = await worker.fetch(request, { BOT_TOKEN, DB: database });
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.equal(payload.user.telegram_id, String(USER.id));
    assert.equal(database.calls[0].values[0], String(USER.id));
    assert.equal(database.calls[0].values[2], USER.username);
    assert.equal(database.calls[1].values[0], "Verified name");
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), ALLOWED_ORIGIN);
});

test("returns only public directory fields from /api/friends", async () => {
    const initData = await createInitData();
    const calls = [];
    const database = {
        prepare(sql) {
            return {
                bind(...values) {
                    calls.push({ sql, values });
                    return this;
                },
                async all() {
                    return {
                        results: [
                            {
                                public_id: "0123456789abcdef0123456789abcdef",
                                display_name: "Friend",
                                first_name: "Friend",
                                last_name: "Example",
                                username: "friend",
                                avatar_url: "https://ik.imagekit.io/example/avatar.webp",
                                telegram_id: "999999999",
                            },
                        ],
                    };
                },
            };
        },
    };
    const request = new Request("https://split-api.test/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ init_data: initData }),
    });

    const response = await worker.fetch(request, { BOT_TOKEN, DB: database });
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(payload.users, [
        {
            public_id: "0123456789abcdef0123456789abcdef",
            display_name: "Friend",
            username: "friend",
            avatar_url: "https://ik.imagekit.io/example/avatar.webp",
        },
    ]);
    assert.match(calls[0].sql, /telegram_id != \?/);
    assert.deepEqual(calls[0].values, [String(USER.id)]);
    assert.equal("telegram_id" in payload.users[0], false);
});

test("keeps an uploaded image when the profile response read fails after a successful D1 update", async () => {
    const initData = await createInitData();
    const uploadedUrl = "https://ik.imagekit.io/firdayywh/splitevents/profile/avatar-test.webp";
    const database = {
        prepare(sql) {
            return {
                bind() {
                    return this;
                },
                async run() {
                    return { success: true };
                },
                async first() {
                    if (sql.includes("AS file_id")) return { file_id: null };
                    if (sql.includes("SELECT telegram_id")) {
                        throw new Error("Transient D1 read failure");
                    }
                    throw new Error("Unexpected D1 query");
                },
            };
        },
    };
    const form = new FormData();
    form.set("init_data", initData);
    form.set("media_type", "avatar");
    form.set(
        "file",
        new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])], {
            type: "image/png",
        }),
        "avatar.png",
    );
    const request = new Request("https://split-api.test/api/profile/media", {
        method: "POST",
        body: form,
    });
    const originalFetch = globalThis.fetch;
    const externalRequests = [];
    let imageKitUploadForm = null;

    globalThis.fetch = async (url, options = {}) => {
        externalRequests.push(String(url));
        if (String(url) === "https://upload.imagekit.io/api/v1/files/upload") {
            imageKitUploadForm = options.body;
            return new Response(JSON.stringify({ fileId: "imagekit-file-1", url: uploadedUrl }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            });
        }
        throw new Error("Unexpected external request: " + String(url));
    };

    try {
        const response = await worker.fetch(request, {
            BOT_TOKEN,
            IMAGEKIT_PRIVATE_KEY: "test-private-key",
            DB: database,
        });
        const payload = await response.json();

        assert.equal(response.status, 200);
        assert.equal(payload.user.avatar_url, uploadedUrl);
        assert.deepEqual(externalRequests, ["https://upload.imagekit.io/api/v1/files/upload"]);
        assert.equal(imageKitUploadForm.get("fileName").endsWith(".webp"), true);
        assert.deepEqual(JSON.parse(imageKitUploadForm.get("transformation")), {
            pre: "w-640,h-640,c-at_max,q-80,f-webp",
        });
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("rejects profile images above the API client limit before sending a request", async () => {
    const originalFetch = globalThis.fetch;
    let requestSent = false;
    globalThis.fetch = async () => {
        requestSent = true;
        throw new Error("The API request must not be sent.");
    };

    try {
        const blob = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" });
        await assert.rejects(
            uploadProfileImage("signed-init-data", "avatar", blob),
            /image_too_large/,
        );
        assert.equal(requestSent, false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("profile media is pre-transformed before it is stored by ImageKit", () => {
    assert.deepEqual(PROFILE_MEDIA_PRE_TRANSFORMATIONS, {
        avatar: "w-640,h-640,c-at_max,q-80,f-webp",
        banner: "w-1600,h-1600,c-at_max,q-80,f-webp",
    });
});

test("tampered login data fails locally without a bot API request", async (t) => {
    const probe = t.mock.method(globalThis, "fetch", async () => Response.json({}));
    const params = new URLSearchParams(await createInitData());
    params.set("user", JSON.stringify({ ...USER, id: 42 }));
    assert.deepEqual(await verifyTelegramInitData(params.toString(), BOT_TOKEN), {
        user: null,
        reason: "signature_mismatch",
    });
    assert.equal(probe.mock.callCount(), 0);
});

test("signed fractional dates and non-numeric IDs cannot reach D1", async () => {
    for (const [data, reason] of [
        [await createInitData(USER, Math.floor(Date.now() / 1000) + 0.5), "invalid_auth_date"],
        [await createInitData({ ...USER, id: "42" }), "invalid_user_data"],
    ])
        assert.deepEqual(await verifyTelegramInitData(data, BOT_TOKEN), { user: null, reason });
});

test("public profile lookup normalizes hex IDs and limits returned fields", async () => {
    const id = "ab".repeat(16);
    const DB = createProfileDatabase({
        public_id: id,
        first_name: "Test",
        telegram_id: "123",
        bio: "private",
    });
    const response = await worker.fetch(
        new Request("https://example.test/api/user", {
            method: "POST",
            body: new URLSearchParams({
                init_data: await createInitData(),
                public_id: id.toUpperCase(),
            }),
        }),
        { DB, BOT_TOKEN },
    );
    assert.equal(response.status, 200);
    assert.deepEqual(DB.calls[0].values, [id, String(USER.id)]);
    assert.deepEqual((await response.json()).user, {
        public_id: id,
        display_name: "Test",
        username: "",
        avatar_url: "",
        banner_url: "",
    });
});
