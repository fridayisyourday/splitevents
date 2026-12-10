import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../worker/index.js";
import { createHmac } from "node:crypto";
import { NOMINATION_DEFINITIONS as definitions } from "../js/nominations/database/definitions.js";
import { canonicalBallot, restoreVotes, VOTE_CLOSES_AT } from "../js/nominations/ballot.js";
import { createNominationState } from "../js/nominations/state.js";
import { createNominationModel } from "../js/nominations/model.js";
import { nomineeById, compareNames } from "../js/nominations/database/nominees.js";

const entries = definitions.map((n) => ({
    id: n.id,
    selection:
        n.type === "duo"
            ? { pairId: n.duoPairs[0].id }
            : { kind: "nominee", nomineeId: n.nomineeIds[0] },
}));
test("only complete, eligible selections survive a ballot round trip", () => {
    const choices = structuredClone(entries);
    choices.find((x) => definitions.find((n) => n.id === x.id).type === "image").selection = {
        kind: "suggestion",
        value: " свой вариант ",
    };
    const votes = canonicalBallot(choices);
    const state = createNominationState();
    restoreVotes(state, votes);
    const model = createNominationModel({ nomineeById, compareNames });
    assert.deepEqual(canonicalBallot(model.buildBallotPayload(state).nominations), votes);
    assert.equal(canonicalBallot(choices.slice(1)), null);
    choices[0].selection = { kind: "nominee", nomineeId: "unknown" };
    assert.equal(canonicalBallot(choices), null);
});
test("Worker persists one whole ballot per verified voter and counts replacements", async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: VOTE_CLOSES_AT - 1000 });
    const sql = new DatabaseSync(":memory:");
    t.after(() => sql.close());
    sql.exec(
        readFileSync(
            new URL("../worker/migrations/0004_nomination_ballots.sql", import.meta.url),
            "utf8",
        ),
    );
    const env = {
        BOT_TOKEN: "test",
        DB: {
            prepare(q) {
                return {
                    bind(...args) {
                        const s = sql.prepare(q);
                        return {
                            first: () => s.get(...args),
                            run: () => s.run(...args),
                            all: () => ({ results: s.all(...args) }),
                        };
                    },
                };
            },
        },
    };
    async function request(id, ballot, suggestionsFor) {
        const params = new URLSearchParams({
            auth_date: String(Math.floor(Date.now() / 1000)),
            user: JSON.stringify({ id }),
        });
        const key = createHmac("sha256", "WebAppData").update("test").digest();
        params.set(
            "hash",
            createHmac("sha256", key)
                .update([...params].map(([k, v]) => k + "=" + v).join("\n"))
                .digest("hex"),
        );
        const form = new URLSearchParams({ init_data: id ? params.toString() : "" });
        if (suggestionsFor) form.set("suggestions_for", suggestionsFor);
        if (ballot) form.set("ballot", JSON.stringify(ballot));
        return worker.fetch(
            new Request("https://example.test/api/ballot", { method: "POST", body: form }),
            env,
        );
    }
    assert.equal((await request(0, entries)).status, 401);
    for (const id of [1, 1, 2]) assert.equal((await request(id, entries)).status, 200);
    const changed = structuredClone(entries);
    changed[0].selection.nomineeId = definitions[0].nomineeIds[1];
    assert.equal((await request(1, changed)).status, 200);
    assert.equal((await request(1, [entries[0]])).status, 400);
    assert.deepEqual((await (await request(1)).json()).votes, canonicalBallot(changed));
    assert.deepEqual((await (await request(3)).json()).votes, []);
    assert.deepEqual(
        sql
            .prepare("SELECT total FROM nomination_results WHERE nomination=?")
            .all(entries[0].id)
            .map((r) => r.total),
        [1, 1],
    );
    const drip = "drip-of-the-year";
    changed.find((entry) => entry.id === drip).selection = {
        kind: "suggestion",
        value: "Тестовый вариант",
    };
    for (const id of [1, 2]) assert.equal((await request(id, changed)).status, 200);
    assert.deepEqual(await (await request(3, null, drip)).json(), {
        suggestions: ["Тестовый вариант"],
    });
    assert.equal((await request(0, null, drip)).status, 401);
    assert.equal((await request(3, null, "pumpkin-king")).status, 400);
    const other = definitions.find((n) => n.type === "image" && n.id !== drip);
    assert.deepEqual(await (await request(3, null, other.id)).json(), { suggestions: [] });
    t.mock.timers.tick(1000);
    assert.equal((await request(1, entries)).status, 409);
});
