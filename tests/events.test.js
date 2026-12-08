import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getActiveEventsCount, getNextActiveEventExpiry } from "../js/events/active-state.js";
import { createEventCatalog, EVENTS } from "../js/events/data.js";

const now = Date.parse("2026-11-27T12:00:00.000Z");
const events = [
    { id: "no-expiry" },
    { id: "later", endsAt: "2026-11-27T14:00:00.000Z" },
    { id: "earlier", endsAt: "2026-11-27T13:00:00.000Z" },
    { id: "expired", endsAt: "2026-11-27T11:00:00.000Z" },
    { id: "invalid", endsAt: "not-a-date" },
];

test("active event count excludes hidden, expired and invalid events", () => {
    assert.equal(getActiveEventsCount(events, new Set(["no-expiry"]), now), 2);
});

test("next expiry is the earliest visible future end time", () => {
    assert.equal(
        getNextActiveEventExpiry(events, new Set(), now),
        Date.parse("2026-11-27T13:00:00.000Z"),
    );
});

test("no future expiry returns positive infinity", () => {
    assert.equal(
        getNextActiveEventExpiry(
            [{ id: "expired", endsAt: "2026-11-27T11:00:00.000Z" }],
            new Set(),
            now,
        ),
        Number.POSITIVE_INFINITY,
    );
});

test("event cards select the mobile portrait cover and retain a desktop fallback", () => {
    const component = readFileSync(
        new URL("../src/components/EventsPage.vue", import.meta.url),
        "utf8",
    );

    assert.match(component, /getEventMobileCoverUrl/);
    assert.match(component, /<picture[\s\S]*?class="event-card-picture"/);
    assert.match(component, /media="\(max-width: 640px\)"/);
    assert.match(component, /:srcset="eventMobileImageUrl\(event\)"/);
    assert.match(component, /:src="eventImageUrl\(event\)"/);
});

test("event cards do not render or retain page-specific partner metadata", () => {
    const component = readFileSync(
        new URL("../src/components/EventsPage.vue", import.meta.url),
        "utf8",
    );

    assert.doesNotMatch(component, /event-card-partner|partnerLogo|совместно с/);
    assert.equal(Object.hasOwn(EVENTS[0], "partners"), false);
});

test("event catalog ignores legacy event-level partner metadata", () => {
    const [event] = createEventCatalog([
        {
            id: "legacy-partnered-event",
            title: "Legacy event",
            dateLabel: "01.01.2027",
            partners: [{ id: "vvt", name: "VVT" }],
        },
    ]);

    assert.equal(Object.hasOwn(event, "partners"), false);
});

test("failed event writes override stale storage until a write succeeds", async (t) => {
    const { readEventIdSet, writeEventIdSet } = await import("../js/events/storage.js");
    let stored = '["old"]';
    let blocked = true;
    const previous = globalThis.window;
    t.after(() => {
        if (previous === undefined) delete globalThis.window;
        else globalThis.window = previous;
    });
    globalThis.window = {
        localStorage: {
            getItem: () => stored,
            setItem: (_, value) => {
                if (blocked) throw new Error("quota");
                stored = value;
            },
        },
    };
    writeEventIdSet("test", 1, ["new"]);
    assert.deepEqual([...readEventIdSet("test", 1)], ["new"]);
    assert.deepEqual([...readEventIdSet("test", 2)], ["old"]);
    blocked = false;
    writeEventIdSet("test", 1, ["saved"]);
    assert.equal(stored, '["saved"]');
    stored = null;
    assert.equal(readEventIdSet("test", 1).size, 0);
});
