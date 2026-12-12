import { handlePosts } from "./posts.js";
import { NOMINATION_DEFINITIONS } from "../js/nominations/database/definitions.js";
import { canonicalBallot, VOTE_CLOSES_AT, VOTE_EVENT } from "../js/nominations/ballot.js";
const ALLOWED_ORIGIN = "https://fridayisyourday.github.io";

function corsHeaders(origin = "") {
    const headers = {
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Telegram-Init-Data",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
    };

    if (origin === ALLOWED_ORIGIN) {
        headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
    }

    return headers;
}

function json(data, status = 200, origin = "") {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            ...corsHeaders(origin),
        },
    });
}

const MAX_API_REQUEST_BYTES = 32 * 1024;
const MAX_PROFILE_MEDIA_REQUEST_BYTES = 6 * 1024 * 1024;
const PROFILE_MEDIA_PRE_TRANSFORMATIONS = Object.freeze({
    avatar: "w-640,h-640,c-at_max,q-80,f-webp",
    banner: "w-1600,h-1600,c-at_max,q-80,f-webp",
});

function getContentType(request) {
    return (request.headers.get("Content-Type") || "").split(";", 1)[0].trim().toLowerCase();
}

async function readRequestBytes(request, maxBytes) {
    const contentLengthHeader = request.headers.get("Content-Length");

    if (contentLengthHeader !== null) {
        const contentLength = Number(contentLengthHeader);
        if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
            return { ok: false, error: "invalid_request", status: 400 };
        }
        if (contentLength > maxBytes) {
            return { ok: false, error: "request_too_large", status: 413 };
        }
    }

    if (!request.body) {
        return { ok: true, bytes: new Uint8Array() };
    }

    const reader = request.body.getReader();
    const chunks = [];
    let totalBytes = 0;

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            totalBytes += value.byteLength;
            if (totalBytes > maxBytes) {
                try {
                    await reader.cancel();
                } catch {
                    // The request is already being rejected; cancellation is best-effort.
                }
                return { ok: false, error: "request_too_large", status: 413 };
            }

            chunks.push(value);
        }
    } catch {
        return { ok: false, error: "invalid_request", status: 400 };
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }

    return { ok: true, bytes };
}

async function readRequestText(request, maxBytes) {
    const result = await readRequestBytes(request, maxBytes);
    if (!result.ok) return result;

    try {
        return {
            ok: true,
            text: new TextDecoder("utf-8", { fatal: true }).decode(result.bytes),
        };
    } catch {
        return { ok: false, error: "invalid_request", status: 400 };
    }
}

async function verifyTelegramInitData(initData, botToken) {
    if (typeof initData !== "string" || !initData.trim()) {
        return { user: null, reason: "missing_init_data" };
    }

    const params = new URLSearchParams(initData);
    const receivedHash = params.get("hash")?.toLowerCase();
    if (!receivedHash) {
        return { user: null, reason: "missing_hash" };
    }
    if (!/^[0-9a-f]{64}$/i.test(receivedHash)) {
        return { user: null, reason: "invalid_hash_format" };
    }

    // Bot-token HMAC validation excludes only "hash".
    // The "signature" field is part of the signed data when Telegram includes it.
    params.delete("hash");

    // Use a locale-independent lexical sort, as required by Telegram's data-check format.
    const entries = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const dataCheckString = entries.map(([key, value]) => key + "=" + value).join("\n");

    const encoder = new TextEncoder();
    // Telegram specifies HMAC(key = "WebAppData", message = botToken).
    const secretKey = await crypto.subtle.importKey(
        "raw",
        encoder.encode("WebAppData"),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const secret = await crypto.subtle.sign("HMAC", secretKey, encoder.encode(botToken));
    const hmacKey = await crypto.subtle.importKey(
        "raw",
        secret,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"],
    );
    const signature = Uint8Array.from(receivedHash.match(/../g), (pair) =>
        Number.parseInt(pair, 16),
    );
    if (
        !(await crypto.subtle.verify("HMAC", hmacKey, signature, encoder.encode(dataCheckString)))
    ) {
        return { user: null, reason: "signature_mismatch" };
    }

    const authDate = Number(params.get("auth_date"));
    if (!Number.isSafeInteger(authDate) || authDate <= 0) {
        return { user: null, reason: "invalid_auth_date" };
    }

    const now = Date.now() / 1000;
    if (now - authDate > 86400 || authDate - now > 300) {
        return { user: null, reason: "auth_data_expired" };
    }

    try {
        const user = JSON.parse(params.get("user") || "null");
        return Number.isSafeInteger(user?.id) && user.id > 0
            ? { user, reason: null }
            : { user: null, reason: "invalid_user_data" };
    } catch {
        return { user: null, reason: "invalid_user_data" };
    }
}

async function authenticateUserForm(request, env) {
    if (!env.BOT_TOKEN) {
        return { error: "telegram_auth_not_configured", status: 503 };
    }

    if (getContentType(request) !== "application/x-www-form-urlencoded") {
        return { error: "invalid_request", status: 400 };
    }

    const body = await readRequestText(request, MAX_API_REQUEST_BYTES);
    if (!body.ok) {
        return { error: body.error, status: body.status };
    }

    const form = new URLSearchParams(body.text);

    const initData = form.get("init_data") || "";
    if (!initData) {
        return { error: "missing_telegram_init_data", status: 401 };
    }

    const verification = await verifyTelegramInitData(initData, String(env.BOT_TOKEN).trim());
    if (!verification.user) {
        return {
            error: "invalid_telegram_init_data",
            reason: verification.reason || "verification_failed",
            status: 401,
        };
    }

    return { form, user: verification.user };
}

function publicProfileSummary(row) {
    return {
        public_id: row.public_id,
        display_name: publicProfileName(row),
        username: row.username || "",
        avatar_url: row.avatar_url || "",
    };
}

function publicProfileName(row) {
    const displayName = typeof row.display_name === "string" ? row.display_name.trim() : "";
    const telegramName = [row.first_name, row.last_name]
        .filter((part) => typeof part === "string" && part.trim())
        .map((part) => part.trim())
        .join(" ");
    return displayName || telegramName || "пользователь";
}

function getVerifiedTelegramPhotoUrl(user) {
    if (!user || typeof user.photo_url !== "string") return null;

    try {
        const photoUrl = new URL(user.photo_url);
        return photoUrl.protocol === "https:" ? photoUrl.href : null;
    } catch {
        return null;
    }
}

function isSupportedImageFile(file, bytes) {
    if (!file || file.size <= 0 || file.size > 5 * 1024 * 1024) return false;

    const matches = {
        "image/jpeg":
            bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
        "image/png":
            bytes.length >= 8 &&
            bytes[0] === 0x89 &&
            bytes[1] === 0x50 &&
            bytes[2] === 0x4e &&
            bytes[3] === 0x47 &&
            bytes[4] === 0x0d &&
            bytes[5] === 0x0a &&
            bytes[6] === 0x1a &&
            bytes[7] === 0x0a,
        "image/webp":
            bytes.length >= 12 &&
            String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
            String.fromCharCode(...bytes.slice(8, 12)) === "WEBP",
    };

    return matches[file.type] === true;
}

function imageKitAuthorization(privateKey) {
    return "Basic " + btoa(String(privateKey).trim() + ":");
}

async function deleteImageKitFile(privateKey, fileId) {
    if (!fileId) return true;

    const response = await fetch("https://api.imagekit.io/v1/files/" + encodeURIComponent(fileId), {
        method: "DELETE",
        headers: {
            Authorization: imageKitAuthorization(privateKey),
        },
    });

    return response.ok || response.status === 404;
}

async function uploadProfileMedia(request, env, origin) {
    if (!env.BOT_TOKEN) {
        return json({ error: "telegram_auth_not_configured" }, 503, origin);
    }
    if (!env.IMAGEKIT_PRIVATE_KEY) {
        return json({ error: "media_storage_not_configured" }, 503, origin);
    }

    if (getContentType(request) !== "multipart/form-data") {
        return json({ error: "invalid_media_payload" }, 400, origin);
    }

    const requestBody = await readRequestBytes(request, MAX_PROFILE_MEDIA_REQUEST_BYTES);
    if (!requestBody.ok) {
        const error =
            requestBody.error === "request_too_large" ? "image_too_large" : "invalid_media_payload";
        return json({ error }, requestBody.status, origin);
    }

    let form;
    try {
        const mediaRequest = new Request(request.url, {
            method: request.method,
            headers: request.headers,
            body: requestBody.bytes,
        });
        form = await mediaRequest.formData();
    } catch {
        return json({ error: "invalid_media_payload" }, 400, origin);
    }

    const initData = form.get("init_data");
    const mediaType = form.get("media_type");
    const file = form.get("file");

    if (mediaType !== "avatar" && mediaType !== "banner") {
        return json({ error: "invalid_media_type" }, 400, origin);
    }
    if (!file || typeof file.arrayBuffer !== "function" || typeof file.size !== "number") {
        return json({ error: "missing_image_file" }, 400, origin);
    }
    if (file.size > 5 * 1024 * 1024) {
        return json({ error: "image_too_large" }, 413, origin);
    }

    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (!isSupportedImageFile(file, bytes)) {
        return json({ error: "unsupported_image_format" }, 415, origin);
    }

    const verification = await verifyTelegramInitData(
        typeof initData === "string" ? initData : "",
        String(env.BOT_TOKEN).trim(),
    );
    if (!verification.user) {
        return json(
            {
                error: "invalid_telegram_init_data",
                reason: verification.reason || "verification_failed",
            },
            401,
            origin,
        );
    }

    const telegramId = String(verification.user.id);
    const urlColumn = mediaType === "avatar" ? "avatar_url" : "banner_url";
    const fileIdColumn = mediaType === "avatar" ? "avatar_file_id" : "banner_file_id";

    try {
        await env.DB.prepare(
            "INSERT INTO users (telegram_id, public_id, username, first_name, last_name, avatar_url, updated_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) " +
                "ON CONFLICT(telegram_id) DO UPDATE SET " +
                "public_id=COALESCE(users.public_id, excluded.public_id), " +
                "avatar_url=CASE WHEN users.avatar_file_id IS NULL AND " +
                "(users.avatar_url IS NULL OR users.avatar_url = '' OR users.avatar_url NOT LIKE 'https://%.imagekit.io/%') " +
                "AND excluded.avatar_url IS NOT NULL THEN excluded.avatar_url ELSE users.avatar_url END, " +
                "username=excluded.username, first_name=excluded.first_name, " +
                "last_name=excluded.last_name, updated_at=CURRENT_TIMESTAMP",
        )
            .bind(
                telegramId,
                crypto.randomUUID().replaceAll("-", ""),
                verification.user.username || null,
                verification.user.first_name || "",
                verification.user.last_name || "",
                getVerifiedTelegramPhotoUrl(verification.user),
            )
            .run();
    } catch (error) {
        console.error("Split API: profile media user upsert failed", error?.name || "Error");
        return json({ error: "database_unavailable" }, 503, origin);
    }

    let previous;
    try {
        previous = await env.DB.prepare(
            "SELECT " + fileIdColumn + " AS file_id FROM users WHERE telegram_id=?",
        )
            .bind(telegramId)
            .first();
    } catch (error) {
        console.error("Split API: profile media lookup failed", error?.name || "Error");
        return json({ error: "database_unavailable" }, 503, origin);
    }

    const fileName = mediaType + "-" + crypto.randomUUID() + ".webp";
    const uploadForm = new FormData();
    uploadForm.set("file", file, fileName);
    uploadForm.set("fileName", fileName);
    uploadForm.set("folder", "/splitevents/profile");
    uploadForm.set("useUniqueFileName", "false");
    uploadForm.set("overwriteFile", "false");
    uploadForm.set(
        "transformation",
        JSON.stringify({ pre: PROFILE_MEDIA_PRE_TRANSFORMATIONS[mediaType] }),
    );

    let uploaded;
    try {
        const uploadResponse = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
            method: "POST",
            headers: {
                Authorization: imageKitAuthorization(env.IMAGEKIT_PRIVATE_KEY),
            },
            body: uploadForm,
        });

        const payload = await uploadResponse.json().catch(() => null);
        if (!uploadResponse.ok || !payload?.fileId || !payload?.url) {
            console.error(
                "Split API: ImageKit upload failed",
                uploadResponse.status,
                uploadResponse.headers.get("x-ik-requestId") || "no_request_id",
            );
            return json({ error: "media_storage_unavailable" }, 502, origin);
        }
        uploaded = payload;
    } catch (error) {
        console.error("Split API: ImageKit request failed", error?.name || "Error");
        return json({ error: "media_storage_unavailable" }, 502, origin);
    }

    try {
        await env.DB.prepare(
            "UPDATE users SET " +
                urlColumn +
                "=?, " +
                fileIdColumn +
                "=?, updated_at=CURRENT_TIMESTAMP WHERE telegram_id=?",
        )
            .bind(uploaded.url, uploaded.fileId, telegramId)
            .run();
    } catch (error) {
        console.error("Split API: profile media database update failed", error?.name || "Error");
        try {
            await deleteImageKitFile(env.IMAGEKIT_PRIVATE_KEY, uploaded.fileId);
        } catch {
            console.warn("Split API: orphan ImageKit asset cleanup failed");
        }
        return json({ error: "database_unavailable" }, 503, origin);
    }

    // The D1 update is committed at this point. A later read failure must not
    // delete the ImageKit asset now referenced by the user's profile.
    let user = { [urlColumn]: uploaded.url };
    try {
        user =
            (await env.DB.prepare(
                "SELECT telegram_id, username, first_name, last_name, display_name, " +
                    "bio, avatar_url, banner_url, is_public, created_at " +
                    "FROM users WHERE telegram_id=?",
            )
                .bind(telegramId)
                .first()) || user;
    } catch (error) {
        console.error("Split API: profile read after media update failed", error?.name || "Error");
    }

    if (previous?.file_id && previous.file_id !== uploaded.fileId) {
        try {
            const deleted = await deleteImageKitFile(env.IMAGEKIT_PRIVATE_KEY, previous.file_id);
            if (!deleted) {
                console.warn("Split API: previous ImageKit asset could not be deleted");
            }
        } catch {
            console.warn("Split API: previous ImageKit asset cleanup failed");
        }
    }

    return json({ user }, 200, origin);
}

export default {
    async fetch(request, env) {
        const requestOrigin = request.headers.get("Origin") || "";

        if (request.method === "OPTIONS") {
            return new Response(null, {
                status: 204,
                headers: corsHeaders(requestOrigin),
            });
        }

        const url = new URL(request.url);

        if (request.method === "POST" && url.pathname === "/api/posts") {
            try {
                const auth = await authenticateUserForm(request, env);
                if (!auth.user) return json({ error: auth.error }, auth.status, requestOrigin);
                return await handlePosts(
                    env.DB,
                    String(auth.user.id),
                    auth.form,
                    publicProfileSummary,
                    (data, status) => json(data, status, requestOrigin),
                );
            } catch {
                return json({ error: "posts_unavailable" }, 503, requestOrigin);
            }
        }

        if (request.method === "POST" && url.pathname === "/api/ballot") {
            try {
                const auth = await authenticateUserForm(request, env);
                if (!auth.user) return json({ error: auth.error }, auth.status, requestOrigin);
                if (auth.form.has("suggestions_for")) {
                    const nomination = auth.form.get("suggestions_for");
                    if (
                        !NOMINATION_DEFINITIONS.some(
                            (n) => n.id === nomination && n.type === "image",
                        )
                    )
                        return json({ error: "invalid_nomination" }, 400, requestOrigin);
                    const { results } = await env.DB.prepare(
                        "SELECT DISTINCT choice FROM nomination_results WHERE event_id=? AND nomination=? AND kind='suggestion' ORDER BY choice",
                    )
                        .bind(VOTE_EVENT, nomination)
                        .all();
                    return json(
                        { suggestions: results.map((row) => row.choice) },
                        200,
                        requestOrigin,
                    );
                }
                const voter = String(auth.user.id);
                if (!auth.form.has("ballot")) {
                    const row = await env.DB.prepare(
                        "SELECT votes FROM nomination_ballots WHERE event_id=? AND telegram_id=?",
                    )
                        .bind(VOTE_EVENT, voter)
                        .first();
                    return json({ votes: row ? JSON.parse(row.votes) : [] }, 200, requestOrigin);
                }
                if (Date.now() >= VOTE_CLOSES_AT)
                    return json({ error: "voting_closed" }, 409, requestOrigin);
                let ballot;
                try {
                    ballot = JSON.parse(auth.form.get("ballot"));
                } catch {
                    return json({ error: "invalid_ballot" }, 400, requestOrigin);
                }
                const votes = canonicalBallot(ballot);
                if (!votes) return json({ error: "invalid_ballot" }, 400, requestOrigin);
                await env.DB.prepare(
                    "INSERT INTO nomination_ballots(event_id,telegram_id,votes) VALUES(?,?,?) ON CONFLICT(event_id,telegram_id) DO UPDATE SET votes=excluded.votes",
                )
                    .bind(VOTE_EVENT, voter, JSON.stringify(votes))
                    .run();
                return json({ votes }, 200, requestOrigin);
            } catch {
                return json({ error: "database_unavailable" }, 503, requestOrigin);
            }
        }

        if (request.method === "GET" && url.pathname === "/health") {
            try {
                const result = await env.DB.prepare("SELECT 1 AS ok").first();
                return json(
                    {
                        ok: result?.ok === 1,
                        service: "split-api",
                        database: "connected",
                    },
                    200,
                    requestOrigin,
                );
            } catch {
                return json({ ok: false, error: "database_unavailable" }, 503, requestOrigin);
            }
        }

        if (request.method === "POST" && url.pathname === "/api/friends") {
            try {
                const auth = await authenticateUserForm(request, env);
                if (!auth.user) {
                    return json(
                        {
                            error: auth.error,
                            ...(auth.reason ? { reason: auth.reason } : {}),
                        },
                        auth.status,
                        requestOrigin,
                    );
                }

                const result = await env.DB.prepare(
                    "SELECT public_id, display_name, first_name, last_name, username, avatar_url " +
                        "FROM users WHERE telegram_id != ? AND public_id IS NOT NULL",
                )
                    .bind(String(auth.user.id))
                    .all();

                const users = (result.results || []).map(publicProfileSummary);

                return json({ users }, 200, requestOrigin);
            } catch (error) {
                console.error("Split API: friends directory failed", error?.name || "Error");
                return json({ error: "database_unavailable" }, 503, requestOrigin);
            }
        }

        if (request.method === "POST" && url.pathname === "/api/user") {
            try {
                const auth = await authenticateUserForm(request, env);
                if (!auth.user) {
                    return json(
                        {
                            error: auth.error,
                            ...(auth.reason ? { reason: auth.reason } : {}),
                        },
                        auth.status,
                        requestOrigin,
                    );
                }

                const publicId = (auth.form.get("public_id") || "").toLowerCase();
                if (!/^[0-9a-f]{32}$/i.test(publicId)) {
                    return json({ error: "invalid_public_id" }, 400, requestOrigin);
                }

                const user = await env.DB.prepare(
                    "SELECT public_id, display_name, first_name, last_name, username, " +
                        "avatar_url, banner_url " +
                        "FROM users WHERE public_id = ? AND telegram_id != ?",
                )
                    .bind(publicId, String(auth.user.id))
                    .first();

                if (!user) {
                    return json({ error: "user_not_found" }, 404, requestOrigin);
                }

                return json(
                    {
                        user: {
                            ...publicProfileSummary(user),
                            banner_url: user.banner_url || "",
                        },
                    },
                    200,
                    requestOrigin,
                );
            } catch (error) {
                console.error("Split API: public profile lookup failed", error?.name || "Error");
                return json({ error: "database_unavailable" }, 503, requestOrigin);
            }
        }

        if (request.method === "POST" && url.pathname === "/api/profile/media") {
            try {
                return await uploadProfileMedia(request, env, requestOrigin);
            } catch (error) {
                console.error("Split API: profile media request failed", error?.name || "Error");
                return json({ error: "media_storage_unavailable" }, 502, requestOrigin);
            }
        }

        if (request.method === "POST" && url.pathname === "/api/me") {
            if (!env.BOT_TOKEN) {
                return json({ error: "telegram_auth_not_configured" }, 503, requestOrigin);
            }

            const contentType = getContentType(request);
            let initData = request.headers.get("X-Telegram-Init-Data") || "";
            let body = null;

            if (
                contentType === "application/x-www-form-urlencoded" ||
                contentType === "application/json"
            ) {
                const requestBody = await readRequestText(request, MAX_API_REQUEST_BYTES);
                if (!requestBody.ok) {
                    return json({ error: requestBody.error }, requestBody.status, requestOrigin);
                }

                if (contentType === "application/x-www-form-urlencoded") {
                    const form = new URLSearchParams(requestBody.text);
                    initData = initData || form.get("init_data") || "";
                    if (form.has("display_name")) {
                        body = { display_name: form.get("display_name") };
                    }
                } else {
                    try {
                        body = JSON.parse(requestBody.text);
                    } catch {
                        return json({ error: "invalid_json" }, 400, requestOrigin);
                    }
                    initData =
                        initData ||
                        (body && typeof body.init_data === "string" ? body.init_data : "");
                }
            }

            if (!initData) {
                return json({ error: "missing_telegram_init_data" }, 401, requestOrigin);
            }

            const verification = await verifyTelegramInitData(
                initData,
                String(env.BOT_TOKEN).trim(),
            );
            if (!verification.user) {
                return json(
                    {
                        error: "invalid_telegram_init_data",
                        reason: verification.reason || "verification_failed",
                    },
                    401,
                    requestOrigin,
                );
            }
            const user = verification.user;

            if (body !== null && (typeof body !== "object" || Array.isArray(body))) {
                return json({ error: "invalid_profile_payload" }, 400, requestOrigin);
            }

            const hasDisplayName =
                body !== null && Object.prototype.hasOwnProperty.call(body, "display_name");

            if (hasDisplayName && typeof body.display_name !== "string") {
                return json({ error: "invalid_display_name" }, 400, requestOrigin);
            }

            if (hasDisplayName && body.display_name.length > 64) {
                return json({ error: "display_name_too_long" }, 400, requestOrigin);
            }

            const telegramId = String(user.id);

            // Identity fields always come from Telegram's signed initData.
            // A client can only update its own optional display_name.
            try {
                await env.DB.prepare(
                    "INSERT INTO users (telegram_id, public_id, username, first_name, last_name, avatar_url, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) " +
                        "ON CONFLICT(telegram_id) DO UPDATE SET " +
                        "public_id=COALESCE(users.public_id, excluded.public_id), " +
                        "avatar_url=CASE WHEN users.avatar_file_id IS NULL AND " +
                        "(users.avatar_url IS NULL OR users.avatar_url = '' OR users.avatar_url NOT LIKE 'https://%.imagekit.io/%') " +
                        "AND excluded.avatar_url IS NOT NULL THEN excluded.avatar_url ELSE users.avatar_url END, " +
                        "username=excluded.username, first_name=excluded.first_name, " +
                        "last_name=excluded.last_name, updated_at=CURRENT_TIMESTAMP",
                )
                    .bind(
                        telegramId,
                        crypto.randomUUID().replaceAll("-", ""),
                        user.username || null,
                        user.first_name || "",
                        user.last_name || "",
                        getVerifiedTelegramPhotoUrl(user),
                    )
                    .run();

                if (hasDisplayName) {
                    const displayName = body.display_name.trim() || null;
                    await env.DB.prepare(
                        "UPDATE users SET display_name=?, updated_at=CURRENT_TIMESTAMP WHERE telegram_id=?",
                    )
                        .bind(displayName, telegramId)
                        .run();
                }

                const profile = await env.DB.prepare(
                    "SELECT telegram_id, username, first_name, last_name, display_name, " +
                        "bio, avatar_url, banner_url, is_public, created_at " +
                        "FROM users WHERE telegram_id=?",
                )
                    .bind(telegramId)
                    .first();

                return json({ user: profile }, 200, requestOrigin);
            } catch (error) {
                console.error("Split API: database operation failed", error?.name || "Error");
                return json({ error: "database_unavailable" }, 503, requestOrigin);
            }
        }

        return json({ error: "not_found" }, 404, requestOrigin);
    },
};

export { verifyTelegramInitData, PROFILE_MEDIA_PRE_TRANSFORMATIONS };
