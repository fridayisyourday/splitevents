/* Local nickname and IndexedDB image storage. */

const databaseName = "splitevents-profile";
const storeName = "images";
let databasePromise = null;

export function readNickname(userId) {
    const key = `splitevents.nickname.v2.${userId}`;
    const legacyKey = "splitevents.nickname.v1";

    try {
        const current = window.localStorage.getItem(key);
        if (current !== null) return current.trim();

        // Migrate the nickname used by the previous app version.
        const legacy = window.localStorage.getItem(legacyKey);
        if (legacy !== null && legacy.trim()) {
            window.localStorage.setItem(key, legacy.trim());
            window.localStorage.removeItem(legacyKey);
            return legacy.trim();
        }
    } catch (error) {
        console.warn("SplitEvents: nickname storage unavailable", error);
    }

    return "";
}

export function writeNickname(userId, value) {
    const key = `splitevents.nickname.v2.${userId}`;

    try {
        if (value) window.localStorage.setItem(key, value);
        else window.localStorage.removeItem(key);
        return true;
    } catch (error) {
        console.warn("SplitEvents: could not save nickname", error);
        return false;
    }
}

function openDatabase() {
    if (!window.indexedDB) {
        return Promise.reject(new Error("IndexedDB is unavailable"));
    }

    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
        let request;

        try {
            request = window.indexedDB.open(databaseName, 1);
        } catch (error) {
            reject(error);
            return;
        }

        request.onupgradeneeded = () => {
            const database = request.result;
            if (!database.objectStoreNames.contains(storeName)) {
                database.createObjectStore(storeName);
            }
        };

        request.onsuccess = () => {
            const database = request.result;
            database.onversionchange = () => {
                database.close();
                databasePromise = null;
            };
            resolve(database);
        };

        request.onerror = () => {
            reject(request.error || new Error("Database open failed"));
        };

        request.onblocked = () => {
            reject(new Error("Database open was blocked"));
        };
    }).catch((error) => {
        databasePromise = null;
        throw error;
    });

    return databasePromise;
}

export function readImage(key) {
    return openDatabase().then(
        (database) =>
            new Promise((resolve, reject) => {
                let transaction;

                try {
                    transaction = database.transaction(storeName, "readonly");
                } catch (error) {
                    reject(error);
                    return;
                }

                const request = transaction.objectStore(storeName).get(key);
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => {
                    reject(request.error || new Error("Image read failed"));
                };
            }),
    );
}

export function writeImage(key, blob) {
    return openDatabase().then(
        (database) =>
            new Promise((resolve, reject) => {
                let transaction;

                try {
                    transaction = database.transaction(storeName, "readwrite");
                } catch (error) {
                    reject(error);
                    return;
                }

                transaction.objectStore(storeName).put(blob, key);
                transaction.oncomplete = () => resolve(true);
                transaction.onerror = () => {
                    reject(transaction.error || new Error("Image save failed"));
                };
                transaction.onabort = () => {
                    reject(transaction.error || new Error("Image save aborted"));
                };
            }),
    );
}

export function optimizeImage(file, maxDimension, quality = 0.8) {
    return new Promise((resolve, reject) => {
        let sourceUrl;

        try {
            sourceUrl = URL.createObjectURL(file);
        } catch (error) {
            reject(error);
            return;
        }

        const image = new Image();

        image.onload = async () => {
            try {
                const width = image.naturalWidth;
                const height = image.naturalHeight;

                if (!width || !height) {
                    throw new Error("Invalid image dimensions");
                }

                const dimension = Number.isFinite(maxDimension) ? Math.max(1, maxDimension) : 1600;
                const scale = Math.min(1, dimension / Math.max(width, height));

                const canvas = document.createElement("canvas");
                canvas.width = Math.max(1, Math.round(width * scale));
                canvas.height = Math.max(1, Math.round(height * scale));

                const context = canvas.getContext("2d");
                if (!context || typeof canvas.toBlob !== "function") {
                    throw new Error("Canvas export is not supported");
                }

                const normalizedQuality = Number.isFinite(quality)
                    ? Math.min(1, Math.max(0.1, quality))
                    : 0.8;
                context.drawImage(image, 0, 0, canvas.width, canvas.height);

                const webpBlob = await new Promise((resolveBlob) => {
                    canvas.toBlob(resolveBlob, "image/webp", normalizedQuality);
                });

                if (webpBlob && webpBlob.type === "image/webp" && webpBlob.size > 0) {
                    resolve(webpBlob);
                    return;
                }

                // Older embedded browsers may not support WebP canvas export.
                const jpegBlob = await new Promise((resolveBlob) => {
                    canvas.toBlob(resolveBlob, "image/jpeg", normalizedQuality);
                });

                if (!jpegBlob || jpegBlob.type !== "image/jpeg" || jpegBlob.size <= 0) {
                    throw new Error("Image conversion failed");
                }

                resolve(jpegBlob);
            } catch (error) {
                reject(error);
            } finally {
                URL.revokeObjectURL(sourceUrl);
            }
        };

        image.onerror = () => {
            URL.revokeObjectURL(sourceUrl);
            reject(new Error("Unsupported image format"));
        };

        image.src = sourceUrl;
    });
}
