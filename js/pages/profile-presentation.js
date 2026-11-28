/* Shared validation for profile media returned by the API. */
import { getSafeImageKitUrl, IMAGEKIT_FOLDERS } from "../media.js";

export function getSafeProfileImageUrl(value) {
    return getSafeImageKitUrl(value, IMAGEKIT_FOLDERS.profile);
}
