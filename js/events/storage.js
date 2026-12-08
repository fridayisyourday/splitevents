/* Shared localStorage adapter for event IDs scoped to a user and device. */
// Only failed writes shadow persistent storage. Successful writes restore cross-tab reads.
const pendingWrites = new Map();

function createStorageKey(prefix, userId) {
    const scope = userId ? "telegram-" + String(userId) : "guest";
    return prefix + scope;
}

export function readEventIdSet(prefix, userId) {
    const key = createStorageKey(prefix, userId);

    if (pendingWrites.has(key)) return new Set(pendingWrites.get(key));
    try {
        const stored = window.localStorage.getItem(key);
        if (stored === null) {
            return new Set();
        }

        const parsed = JSON.parse(stored);
        return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []);
    } catch {
        return new Set();
    }
}

export function writeEventIdSet(prefix, userId, ids) {
    const key = createStorageKey(prefix, userId);
    const values = Array.from(ids);

    try {
        window.localStorage.setItem(key, JSON.stringify(values));
        pendingWrites.delete(key);
    } catch {
        pendingWrites.set(key, values);
    }
}
