const VALID_THEMES = new Set(["light", "dark"]);

export function normalizeTheme(theme) {
    return VALID_THEMES.has(theme) ? theme : "light";
}

export function resolvePageTheme(page, baseTheme, savedEventTheme, currentTheme) {
    const eventThemeActive =
        page === "nominations" &&
        (typeof savedEventTheme === "boolean"
            ? savedEventTheme
            : currentTheme === "event");

    return eventThemeActive ? "event" : normalizeTheme(baseTheme);
}

export function getStoredTheme(storage) {
    try {
        const saved = storage?.getItem("splitevents-color-scheme");
        return VALID_THEMES.has(saved) ? saved : null;
    } catch {
        return null;
    }
}

export function resolveTheme(savedTheme, telegramTheme, systemDark) {
    if (VALID_THEMES.has(savedTheme)) return savedTheme;
    if (VALID_THEMES.has(telegramTheme)) return telegramTheme;
    return systemDark ? "dark" : "light";
}

export function applyTheme(theme, root = document.documentElement) {
    const normalized = theme === "event" ? "event" : normalizeTheme(theme);
    root.dataset.colorScheme = normalized;
    return normalized;
}

export function saveTheme(theme, storage = window.localStorage) {
    const normalized = normalizeTheme(theme);
    try {
        storage?.setItem("splitevents-color-scheme", normalized);
    } catch {
        // Theme still works for the current session when storage is unavailable.
    }
    return normalized;
}

const EVENT_THEME_STORAGE_KEY = "splitevents-event-theme-active";

function getSessionStorage() {
    if (typeof window === "undefined") return null;

    try {
        return window.sessionStorage;
    } catch {
        return null;
    }
}

export function getStoredEventTheme(storage = getSessionStorage()) {
    try {
        const saved = storage?.getItem(EVENT_THEME_STORAGE_KEY);
        if (saved === "true") return true;
        if (saved === "false") return false;
        return null;
    } catch {
        return null;
    }
}

export function saveEventTheme(isActive, storage = getSessionStorage()) {
    const normalized = Boolean(isActive);

    try {
        storage?.setItem(EVENT_THEME_STORAGE_KEY, String(normalized));
    } catch {
        // Event theme still works for the current page when storage is unavailable.
    }

    return normalized;
}

export function clearEventTheme(storage = getSessionStorage()) {
    try {
        storage?.removeItem(EVENT_THEME_STORAGE_KEY);
    } catch {
        // Event theme state is optional and is cleared on the next successful navigation.
    }
}
