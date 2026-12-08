import assert from "node:assert/strict";
import test from "node:test";
import { fetchFriends, fetchPublicProfile } from "../js/api.js";
import { getPublicUserId } from "../js/navigation.js";

test("mixed-case profile links use canonical IDs throughout the request", async (t) => {
    const id = "ab".repeat(16);
    assert.equal(getPublicUserId("#/users/" + id.toUpperCase()), id);
    t.mock.method(globalThis, "fetch", async (_, options) => {
        assert.equal(options.body.get("public_id"), id);
        return Response.json({ user: { public_id: id } });
    });
    assert.deepEqual(await fetchPublicProfile("data", id.toUpperCase()), { public_id: id });
});

test("both directory requests forward cancellation", async (t) => {
    const signal = AbortSignal.abort();
    t.mock.method(globalThis, "fetch", async (_, options) => options.signal.throwIfAborted());
    await assert.rejects(fetchFriends("data", signal), { name: "AbortError" });
    await assert.rejects(fetchPublicProfile("data", "ab".repeat(16), signal), {
        name: "AbortError",
    });
});
