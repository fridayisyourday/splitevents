/* Shared clipboard helper with a fallback for embedded browsers. */
export async function copyTextToClipboard(value) {
    const text = typeof value === "string" ? value : String(value ?? "");
    if (!text) throw new Error("Clipboard text is empty");

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
    }

    if (typeof document === "undefined" || !document.body) {
        throw new Error("Clipboard is unavailable");
    }

    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    field.style.pointerEvents = "none";
    document.body.appendChild(field);

    try {
        field.select();
        if (!document.execCommand("copy")) throw new Error("Clipboard is unavailable");
    } finally {
        field.remove();
    }
}
