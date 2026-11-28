/* Shared validation for profile media returned by the API. */
import { getSafeImageKitUrl, IMAGEKIT_FOLDERS } from "../media.js";

export function getProfileDisplayName(user) {
    const value = user?.display_name;
    return typeof value === "string" && value.trim() ? value.trim() : "пользователь";
}

export function getProfileUsername(user) {
    const value = user?.username;
    const username = typeof value === "string" ? value.trim().replace(/^@/, "") : "";
    return username ? "@" + username : "тег не указан";
}

export function getSafeProfileImageUrl(value) {
    return getSafeImageKitUrl(value, IMAGEKIT_FOLDERS.profile);
}
