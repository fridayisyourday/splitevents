/* Shared ImageKit URL construction, validation and delivery optimization. */
export const IMAGEKIT_ENDPOINT_ID = "firdayywh";
export const IMAGEKIT_LIBRARY_ROOT = "splitevents";
export const IMAGEKIT_FOLDERS = Object.freeze({
    profile: "profile",
    servers: "servers",
    events: "events",
    partners: "partners",
    nominees: "nominees",
    nominations: "nominations",
});

export const IMAGEKIT_TRANSFORMATIONS = Object.freeze({
    eventCover: "w-1000,q-78,f-webp",
    eventCoverMobile: "w-900,q-78,f-webp",
    partnerLogo: "w-400,q-88,f-webp",
    nomineeAvatar: "w-400,q-78,f-webp",
    nominationArtwork: "w-750,q-80,f-webp",
    serverBanner: "w-1200,q-78,f-webp",
    serverGallery: "w-900,q-80,f-webp",
    profileAvatar: "w-320,q-78,f-webp",
    profileBanner: "w-1400,q-78,f-webp",
});

const IMAGEKIT_ORIGIN = "https://ik.imagekit.io";
const IMAGEKIT_ROOT = IMAGEKIT_ORIGIN + "/" + IMAGEKIT_ENDPOINT_ID + "/" + IMAGEKIT_LIBRARY_ROOT;
const IMAGEKIT_FOLDER_NAMES = new Set(Object.values(IMAGEKIT_FOLDERS));

function isSafePathSegment(segment) {
    return (
        Boolean(segment) &&
        segment !== "." &&
        segment !== ".." &&
        !segment.includes("/") &&
        !segment.includes("\\") &&
        !segment.includes("?") &&
        !segment.includes("#")
    );
}

function getAssetSegments(relativePath) {
    const segments = String(relativePath || "").split("/");
    return segments.length && segments.every(isSafePathSegment) ? segments : [];
}

function isValidId(value) {
    return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function applyTransformation(value, transformation) {
    if (!transformation) return value;

    const url = new URL(value);
    url.searchParams.set("tr", transformation);
    return url.href;
}

/**
 * Builds a public URL for an asset under /splitevents.
 * Pass a path relative to the library root and an optional ImageKit transformation.
 */
export function getImageKitAssetUrl(relativePath, transformation = "") {
    const segments = getAssetSegments(relativePath);
    if (!segments.length || !IMAGEKIT_FOLDER_NAMES.has(segments[0])) return "";

    const url =
        IMAGEKIT_ROOT + "/" + segments.map((segment) => encodeURIComponent(segment)).join("/");
    return applyTransformation(url, transformation);
}

/**
 * Validates URLs returned by ImageKit Upload API or stored as asset references.
 * Optional transformations affect delivery only; they do not create another stored original.
 */
export function getSafeImageKitUrl(value, expectedFolder = "", transformation = "") {
    if (typeof value !== "string" || !value.trim()) return "";

    try {
        const url = new URL(value);
        if (
            url.protocol !== "https:" ||
            url.hostname !== "ik.imagekit.io" ||
            url.username ||
            url.password ||
            url.port
        ) {
            return "";
        }

        const encodedSegments = url.pathname.split("/").filter(Boolean);
        const segments = encodedSegments.map((segment) => decodeURIComponent(segment));
        const folder = segments[2];

        if (
            segments.length < 4 ||
            segments[0] !== IMAGEKIT_ENDPOINT_ID ||
            segments[1] !== IMAGEKIT_LIBRARY_ROOT ||
            !IMAGEKIT_FOLDER_NAMES.has(folder) ||
            (expectedFolder && folder !== expectedFolder) ||
            !segments.every(isSafePathSegment)
        ) {
            return "";
        }

        return applyTransformation(url.href, transformation);
    } catch {
        return "";
    }
}

export function getEventCoverUrl(eventId) {
    if (!isValidId(eventId)) return "";
    return getImageKitAssetUrl(
        IMAGEKIT_FOLDERS.events + "/" + eventId + "/cover.webp",
        IMAGEKIT_TRANSFORMATIONS.eventCover,
    );
}

export function getEventMobileCoverUrl(eventId) {
    if (!isValidId(eventId)) return "";
    return getImageKitAssetUrl(
        IMAGEKIT_FOLDERS.events + "/" + eventId + "/cover-mobile.webp",
        IMAGEKIT_TRANSFORMATIONS.eventCoverMobile,
    );
}

export function getPartnerLogoUrl(partnerId) {
    if (!isValidId(partnerId)) return "";
    return getImageKitAssetUrl(
        IMAGEKIT_FOLDERS.partners + "/" + partnerId + ".webp",
        IMAGEKIT_TRANSFORMATIONS.partnerLogo,
    );
}

export function getNomineeAvatarUrl(nomineeId) {
    if (!isValidId(nomineeId)) return "";
    const url = new URL(
        getImageKitAssetUrl(
            IMAGEKIT_FOLDERS.nominees + "/" + nomineeId + ".webp",
            IMAGEKIT_TRANSFORMATIONS.nomineeAvatar,
        ),
    );
    url.searchParams.set("v", nomineeId === "otorgy" ? "20261213-1" : "20261212-3");
    return url.href;
}

export function getNominationArtworkUrl(nominationId) {
    if (!isValidId(nominationId)) return "";
    const url = new URL(
        getImageKitAssetUrl(
            IMAGEKIT_FOLDERS.nominations + "/" + nominationId + ".webp",
            IMAGEKIT_TRANSFORMATIONS.nominationArtwork,
        ),
    );
    url.searchParams.set("v", "2");
    return url.href;
}

export function getServerBannerUrl(serverId) {
    if (!isValidId(serverId)) return "";
    return getImageKitAssetUrl(
        IMAGEKIT_FOLDERS.servers + "/" + serverId + "/banner.webp",
        IMAGEKIT_TRANSFORMATIONS.serverBanner,
    );
}

export function getServerGalleryImageUrl(serverId, fileName) {
    if (
        !isValidId(serverId) ||
        typeof fileName !== "string" ||
        !/^gallery-[0-9]{2}\.webp$/.test(fileName)
    ) {
        return "";
    }

    return getImageKitAssetUrl(
        IMAGEKIT_FOLDERS.servers + "/" + serverId + "/" + fileName,
        IMAGEKIT_TRANSFORMATIONS.serverGallery,
    );
}
