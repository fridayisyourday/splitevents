// Apply once to D1 before enabling /api/posts. Each statement is also used by the SQLite tests.
export const postSchema = [
    `CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        author TEXT NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
        body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
        created INTEGER NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS posts_by_author ON posts(author, id DESC)",
    `CREATE TABLE IF NOT EXISTS post_likes (
        post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        viewer TEXT NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
        PRIMARY KEY(post_id, viewer)
    )`,
    `CREATE TABLE IF NOT EXISTS post_activity (
        author TEXT PRIMARY KEY REFERENCES users(telegram_id) ON DELETE CASCADE,
        last_post INTEGER NOT NULL
    )`,
    `CREATE TRIGGER IF NOT EXISTS retain_ten_posts AFTER INSERT ON posts BEGIN
        INSERT OR REPLACE INTO post_activity(author,last_post) VALUES(NEW.author, NEW.created);
        DELETE FROM posts WHERE id IN (SELECT id FROM posts WHERE author=NEW.author ORDER BY id DESC LIMIT -1 OFFSET 10);
    END`,
];

const reactions = `(SELECT COUNT(*) FROM post_likes WHERE post_id=p.id) AS likes,
    EXISTS(SELECT 1 FROM post_likes WHERE post_id=p.id AND viewer=?1) AS liked`;

export async function handlePosts(db, viewer, form, profileSummary, respond) {
    const action = form.get("action");
    const id = Number(form.get("id"));
    const fail = (error, status = 400) => respond({ error }, status);
    if (action === "list") {
        const scope = form.get("scope");
        if (!["home", "profile"].includes(scope) && !/^[a-f0-9]{32}$/.test(scope))
            return fail("invalid_scope");
        const filter =
            scope === "home"
                ? ""
                : scope === "profile"
                  ? "WHERE p.author=?1"
                  : "WHERE p.author=(SELECT telegram_id FROM users WHERE public_id=?2)";
        const query =
            db.prepare(`SELECT p.id,p.body,p.created,p.author=?1 AS mine,u.public_id,u.display_name,u.first_name,u.last_name,u.username,u.avatar_url,${reactions}
            FROM posts p JOIN users u ON u.telegram_id=p.author ${filter} ORDER BY p.id DESC LIMIT 10`);
        const { results } = await query
            .bind(viewer, ...(filter.includes("?2") ? [scope] : []))
            .all();
        return respond({
            posts: results.map((row) => ({
                id: row.id,
                body: row.body,
                created: row.created,
                mine: !!row.mine,
                author: profileSummary(row),
                likes: row.likes,
                liked: !!row.liked,
            })),
        });
    }
    if (action === "create") {
        const body = (form.get("body") || "").trim();
        if (!body || body.includes("\0") || Array.from(body).length > 2000)
            return fail("invalid_body");
        const replace = Number(form.get("replace") || 0);
        if (!Number.isSafeInteger(replace) || replace < 0) return fail("invalid_post");
        // Compare the confirmed oldest id inside the write so a stale tab cannot evict a different post.
        const created = await db
            .prepare(
                `INSERT INTO posts(author,body,created)
            SELECT ?1,?2,?3 FROM users WHERE telegram_id=?1 AND public_id IS NOT NULL
            AND NOT EXISTS(SELECT 1 FROM post_activity WHERE author=?1 AND last_post>?3-30000)
            AND COALESCE((SELECT id FROM posts WHERE author=?1 ORDER BY id DESC LIMIT 1 OFFSET 9),0)=?4 RETURNING id`,
            )
            .bind(viewer, body, Date.now(), replace)
            .first();
        if (created) return respond(created);
        const activity = await db
            .prepare("SELECT last_post FROM post_activity WHERE author=?")
            .bind(viewer)
            .first();
        if (activity && Date.now() - activity.last_post < 30000) return fail("slow_down", 429);
        const oldest = await db
            .prepare(
                "SELECT id,substr(body,1,80) AS preview FROM posts WHERE author=? ORDER BY id DESC LIMIT 1 OFFSET 9",
            )
            .bind(viewer)
            .first();
        if (oldest) return respond({ confirm: oldest });
        return fail("retry_post", 409);
    }
    if (!Number.isSafeInteger(id) || id < 1) return fail("invalid_post");
    if (action === "delete") {
        const deleted = await db
            .prepare("DELETE FROM posts WHERE id=? AND author=? RETURNING id")
            .bind(id, viewer)
            .first();
        return deleted ? respond(deleted) : fail("missing_post", 404);
    }
    if (action === "like" || action === "unlike") {
        const statement =
            action === "like"
                ? "INSERT OR IGNORE INTO post_likes(post_id,viewer) SELECT id,?1 FROM posts WHERE id=?2 AND EXISTS(SELECT 1 FROM users WHERE telegram_id=?1)"
                : "DELETE FROM post_likes WHERE viewer=?1 AND post_id=?2";
        const [, result] = await db.batch([
            db.prepare(statement).bind(viewer, id),
            db.prepare(`SELECT ${reactions} FROM posts p WHERE p.id=?2`).bind(viewer, id),
        ]);
        const row = result.results[0];
        return row ? respond({ likes: row.likes, liked: !!row.liked }) : fail("missing_post", 404);
    }
    return fail("invalid_action");
}
