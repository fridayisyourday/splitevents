import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import assert from "node:assert/strict";
import { handlePosts, postSchema } from "../worker/posts.js";

test("feeds, reactions and confirmed eviction are scoped to the signed-in user", async () => {
    const sql = new DatabaseSync(":memory:");
    sql.exec(`CREATE TABLE users(telegram_id TEXT PRIMARY KEY,public_id TEXT,display_name,first_name,last_name,username,avatar_url);
 INSERT INTO users(telegram_id,public_id) VALUES('a','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),('b','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');`);
    for (const statement of postSchema) sql.exec(statement);
    const db = {
        prepare(query) {
            const stmt = sql.prepare(query);
            return {
                bind(...values) {
                    const args = query.includes("?1")
                        ? [Object.fromEntries(values.map((v, i) => ["?" + (i + 1), v]))]
                        : values;
                    return {
                        first: () => stmt.get(...args),
                        all: () => ({ results: stmt.all(...args) }),
                    };
                },
            };
        },
        batch: (items) => items.map((item) => item.all()),
    };
    const call = (user, action, fields = {}) =>
        handlePosts(
            db,
            user,
            new URLSearchParams({ action, ...fields }),
            (r) => r.public_id,
            (data) => data,
        );
    const create = (body, replace = 0) => call("a", "create", { body, replace });
    const list = async (scope) => (await call("a", "list", { scope })).posts;
    assert.equal((await create("  ")).error, "invalid_body");
    assert.equal((await create("x".repeat(2001))).error, "invalid_body");
    const { id } = await create("first");
    assert.equal((await create("again")).error, "slow_down");
    assert.equal((await call("b", "delete", { id })).error, "missing_post");
    for (const action of ["like", "like", "unlike", "like"]) {
        const result = await call("b", action, { id });
        assert.equal(result.likes, action === "like" ? 1 : 0);
    }
    await call("b", "create", { body: "other" });
    for (let i = 2; i <= 10; i++) {
        sql.exec("UPDATE post_activity SET last_post=0");
        await create(String(i));
    }
    sql.exec("UPDATE post_activity SET last_post=0");
    assert.equal((await create("eleven")).confirm.id, id);
    assert.equal((await create("eleven", id + 1)).confirm.id, id);
    await create("eleven", id);
    assert.equal((await list("home")).length, 10);
    assert.deepEqual(
        (await list("profile")).map((p) => p.body),
        ["eleven", "10", "9", "8", "7", "6", "5", "4", "3", "2"],
    );
    assert.equal((await list("b".repeat(32)))[0].body, "other");
    assert.equal(sql.prepare("SELECT count(*) n FROM post_likes").get().n, 0);
    assert.equal((await call("a", "delete", { id: (await list("home"))[0].id })).id, 12);
    sql.close();
});
