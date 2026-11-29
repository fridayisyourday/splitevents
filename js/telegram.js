/* Telegram Mini Apps integration. */
import {
    getStoredEventTheme,
    getStoredTheme,
    resolvePageTheme,
    resolveTheme,
} from "./theme.js";
import { getCurrentPage } from "./navigation.js";
const webApp = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

const user = webApp && webApp.initDataUnsafe ? webApp.initDataUnsafe.user || null : null;

let backButtonHandler = null;
let backButtonBound = false;

function getPreferredColorScheme() {
    if (webApp && (webApp.colorScheme === "dark" || webApp.colorScheme === "light")) {
        return webApp.colorScheme;
    }

    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}

function applyTheme() {
    const savedTheme = getStoredTheme(window.localStorage);
    const systemDark = Boolean(
        window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
    const colorScheme = resolveTheme(savedTheme, getPreferredColorScheme(), systemDark);
    const root = document.documentElement;
    const appliedTheme = resolvePageTheme(
        getCurrentPage(),
        colorScheme,
        getStoredEventTheme(),
        root.dataset.colorScheme,
    );
    const eventThemeActive = appliedTheme === "event";
    const background = eventThemeActive
        ? "#191919"
        : colorScheme === "dark"
          ? "#000000"
          : "#FFFFFF";

    root.style.colorScheme = eventThemeActive ? "dark" : colorScheme;
    root.dataset.baseColorScheme = colorScheme;
    root.dataset.colorScheme = appliedTheme;

    if (webApp) {
        try {
            if (typeof webApp.setBackgroundColor === "function") {
                webApp.setBackgroundColor(background);
            }
            if (typeof webApp.setHeaderColor === "function") {
                webApp.setHeaderColor(background);
            }
        } catch (error) {
            console.warn("SplitEvents: could not update Telegram theme", error);
        }
    }

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = background;
}

function updateViewport() {
    if (!webApp) return;

    const root = document.documentElement;
    const stableHeight = Number(webApp.viewportStableHeight);
    const viewportHeight = Number(webApp.viewportHeight);
    const height = stableHeight > 0 ? stableHeight : viewportHeight;

    if (Number.isFinite(height) && height > 0) {
        root.style.setProperty("--app-viewport-height", `${height}px`);
    }

    const safeArea = webApp.safeAreaInset || {};
    const contentSafeArea = webApp.contentSafeAreaInset || {};

    ["top", "right", "bottom", "left"].forEach((side) => {
        const safeValue = Number(safeArea[side]);
        const contentValue = Number(contentSafeArea[side]);

        root.style.setProperty(
            `--app-safe-${side}`,
            `${Number.isFinite(safeValue) && safeValue > 0 ? safeValue : 0}px`,
        );
        root.style.setProperty(
            `--app-content-safe-${side}`,
            `${Number.isFinite(contentValue) && contentValue > 0 ? contentValue : 0}px`,
        );
    });
}

export function initTelegram({ onBack } = {}) {
    backButtonHandler = typeof onBack === "function" ? onBack : null;

    if (!webApp) {
        applyTheme();

        const mediaQuery = window.matchMedia
            ? window.matchMedia("(prefers-color-scheme: dark)")
            : null;

        if (mediaQuery && typeof mediaQuery.addEventListener === "function") {
            mediaQuery.addEventListener("change", applyTheme);
        } else if (mediaQuery && typeof mediaQuery.addListener === "function") {
            mediaQuery.addListener(applyTheme);
        }

        return;
    }

    try {
        if (typeof webApp.ready === "function") webApp.ready();
        if (typeof webApp.expand === "function") webApp.expand();
    } catch (error) {
        console.warn("SplitEvents: Telegram initialization failed", error);
    }

    applyTheme();
    updateViewport();

    if (typeof webApp.onEvent === "function") {
        webApp.onEvent("themeChanged", applyTheme);
        webApp.onEvent("viewportChanged", updateViewport);
        webApp.onEvent("safeAreaChanged", updateViewport);
        webApp.onEvent("contentSafeAreaChanged", updateViewport);
    }

    if (!backButtonBound && webApp.BackButton && typeof webApp.BackButton.onClick === "function") {
        webApp.BackButton.onClick(() => {
            if (backButtonHandler) backButtonHandler();
        });
        backButtonBound = true;
    }
}

export function setTelegramBackButtonVisible(visible) {
    if (!webApp || !webApp.BackButton) return;

    try {
        if (visible && typeof webApp.BackButton.show === "function") {
            webApp.BackButton.show();
        } else if (!visible && typeof webApp.BackButton.hide === "function") {
            webApp.BackButton.hide();
        }
    } catch (error) {
        console.warn("SplitEvents: Telegram BackButton update failed", error);
    }
}

export function getTelegramInitData() {
    return webApp && typeof webApp.initData === "string" ? webApp.initData : "";
}

export function getTelegramUserId() {
    return user && user.id !== undefined ? String(user.id) : "guest";
}

export function getTelegramName() {
    const firstName = user && user.first_name ? String(user.first_name) : "";
    const lastName = user && user.last_name ? String(user.last_name) : "";

    return [firstName, lastName].filter(Boolean).join(" ").trim() || "Пользователь Telegram";
}

export function getTelegramTag() {
    const username = user && user.username ? String(user.username).trim().replace(/^@/, "") : "";

    return username ? `@${username}` : "Тег не указан";
}

export function getTelegramPhotoUrl() {
    const value = user && user.photo_url ? String(user.photo_url).trim() : "";
    if (!value) return "";

    try {
        const url = new URL(value);
        return url.protocol === "https:" ? url.href : "";
    } catch (error) {
        return "";
    }
}

// initDataUnsafe is used for display only. It is not server-verified identity data.
