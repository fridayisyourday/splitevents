/* Shared validation for profile media returned by the API. */
import { getSafeImageKitUrl, IMAGEKIT_FOLDERS, IMAGEKIT_TRANSFORMATIONS } from "../media.js";

const ADMIN_TELEGRAM_USERNAMES = new Set(["fridayisyourday", "iriskanag1bator", "burgomistrr"]);

/* Presentation-only role marker; never use this username check for authorization. */
export function isAdministratorUsername(value) {
    const username = typeof value === "string" ? value.trim().replace(/^@/, "").toLowerCase() : "";
    return ADMIN_TELEGRAM_USERNAMES.has(username);
}

export function getProfileDisplayName(user) {
    const value = user?.display_name;
    return typeof value === "string" && value.trim() ? value.trim() : "пользователь";
}

export function getProfileUsername(user) {
    const value = user?.username;
    const username = typeof value === "string" ? value.trim().replace(/^@/, "") : "";
    return username ? "@" + username : "тег не указан";
}

export function getSafeProfileImageUrl(value, mediaType = "avatar") {
    const transformation =
        mediaType === "banner"
            ? IMAGEKIT_TRANSFORMATIONS.profileBanner
            : IMAGEKIT_TRANSFORMATIONS.profileAvatar;
    return getSafeImageKitUrl(value, IMAGEKIT_FOLDERS.profile, transformation);
}
