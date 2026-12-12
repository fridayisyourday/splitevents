import { normalizePublicId } from "./navigation.js";
const API_BASE_URL = "https://split-api.fridayisyourday.workers.dev";

/* Parse API responses consistently and preserve server-provided error codes. */
async function readJsonResponse(response, invalidResponseMessage) {
    let payload;
    try {
        payload = await response.json();
    } catch {
        throw new Error(invalidResponseMessage);
    }

    if (!response.ok) {
        const reason = payload?.reason || payload?.error || "HTTP " + response.status;
        throw new Error(reason);
    }

    return payload;
}

async function requestMyProfile(initData, body = null) {
    if (typeof initData !== "string" || !initData.trim()) {
        throw new Error("Telegram initData is unavailable.");
    }

    // URL-encoded POST is CORS-safelisted, avoiding a custom-header preflight.
    const form = new URLSearchParams();
    form.set("init_data", initData);

    if (body !== null && Object.prototype.hasOwnProperty.call(body, "display_name")) {
        form.set("display_name", body.display_name);
    }

    const payload = await postForm("/api/me", form, "Split API returned an invalid response.");

    if (!payload || !payload.user || !payload.user.telegram_id) {
        throw new Error("Split API did not return a verified user.");
    }

    return payload.user;
}

export async function syncTelegramUser(initData, localDisplayName = "") {
    let user = await requestMyProfile(initData);

    // Migrate a nickname saved by an older version only when the server has none.
    if (
        (user.display_name === null || user.display_name === undefined) &&
        typeof localDisplayName === "string" &&
        localDisplayName.trim()
    ) {
        user = await updateTelegramDisplayName(initData, localDisplayName);
    }

    return user;
}

export async function updateTelegramDisplayName(initData, displayName) {
    if (typeof displayName !== "string" || displayName.length > 64) {
        throw new Error("Display name must be a string of up to 64 characters.");
    }

    return requestMyProfile(initData, {
        display_name: displayName.trim(),
    });
}

export async function uploadProfileImage(initData, mediaType, blob) {
    if (typeof initData !== "string" || !initData.trim()) {
        throw new Error("missing_telegram_init_data");
    }
    if (mediaType !== "avatar" && mediaType !== "banner") {
        throw new Error("invalid_media_type");
    }
    if (!(blob instanceof Blob) || blob.size <= 0) {
        throw new Error("invalid_media_payload");
    }
    if (blob.size > 5 * 1024 * 1024) {
        throw new Error("image_too_large");
    }

    const form = new FormData();
    form.set("init_data", initData);
    form.set("media_type", mediaType);
    const extension =
        blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    form.set("file", blob, mediaType + "." + extension);

    const payload = await postForm(
        "/api/profile/media",
        form,
        "Split API returned an invalid media response.",
    );

    if (
        !payload ||
        !payload.user ||
        typeof payload.user[mediaType + "_url"] !== "string" ||
        !payload.user[mediaType + "_url"].trim()
    ) {
        throw new Error("invalid_media_response");
    }

    return payload.user;
}

async function requestAuthenticatedForm(path, initData, fields, signal) {
    if (typeof initData !== "string" || !initData.trim()) {
        throw new Error("missing_telegram_init_data");
    }

    const form = new URLSearchParams();
    form.set("init_data", initData);

    Object.entries(fields).forEach(([key, value]) => {
        form.set(key, String(value));
    });

    return postForm(path, form, "invalid_server_response", signal);
}

async function postForm(path, form, invalidResponseMessage, signal) {
    const response = await fetch(API_BASE_URL + path, {
        method: "POST",
        body: form,
        signal,
        credentials: "omit",
        cache: "no-store",
    });

    return readJsonResponse(response, invalidResponseMessage);
}

export async function fetchFriends(initData, signal) {
    const payload = await requestAuthenticatedForm("/api/friends", initData, {}, signal);
    if (!payload || !Array.isArray(payload.users)) {
        throw new Error("invalid_friends_response");
    }

    return payload.users;
}

export async function fetchPublicProfile(initData, publicId, signal) {
    const id = normalizePublicId(publicId);
    if (!id) {
        throw new Error("invalid_public_id");
    }

    const payload = await requestAuthenticatedForm(
        "/api/user",
        initData,
        {
            public_id: id,
        },
        signal,
    );

    if (!payload || !payload.user || payload.user.public_id !== id) {
        throw new Error("invalid_public_profile_response");
    }

    return payload.user;
}

export async function requestBallot(initData, ballot, signal) {
    const fields = ballot === undefined ? {} : { ballot: JSON.stringify(ballot) };
    const response = await requestAuthenticatedForm("/api/ballot", initData, fields, signal);
    if (!Array.isArray(response?.votes)) throw new Error("invalid_ballot_response");
    return response.votes;
}

export async function fetchSuggestions(initData, nominationId, signal) {
    const response = await requestAuthenticatedForm(
        "/api/ballot",
        initData,
        { suggestions_for: nominationId },
        signal,
    );
    if (!Array.isArray(response?.suggestions)) throw new Error("invalid_suggestions_response");
    return response.suggestions;
}

export function requestPosts(initData, fields, signal) {
    return requestAuthenticatedForm("/api/posts", initData, fields, signal);
}
