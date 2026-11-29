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

test("event cards do not render partner labels or logos", () => {
    const component = readFileSync(
        new URL("../src/components/EventsPage.vue", import.meta.url),
        "utf8",
    );

    assert.doesNotMatch(component, /event-card-partners/);
    assert.doesNotMatch(component, /getPartnerLogoUrl/);
    assert.doesNotMatch(component, /совместно с/);
});

test("SQUASH page renders the configured partner logos in its existing slot", () => {
    const component = readFileSync(
        new URL("../src/components/NominationsPage.vue", import.meta.url),
        "utf8",
    );

    assert.match(component, /squashPartners/);
    assert.match(component, /getPartnerLogoUrl/);
    assert.match(component, /IMAGEKIT_FOLDERS\.partners/);
    assert.match(component, /class="squash-partners-logos"/);
    assert.match(component, /class="squash-partner-placeholder squash-partner-logo"/);
    assert.match(component, /markPartnerLogoFailed/);
});

test("SQUASH event includes the three ImageKit partner logos", () => {
    assert.deepEqual(EVENTS[0].partners, [
        { id: "vvt", name: "VVT" },
        { id: "pp", name: "PP" },
        { id: "ts", name: "TS" },
    ]);
});

test("event records without partners default to an empty partner list", () => {
    const [event] = createEventCatalog([
        { id: "no-partners", title: "No partners", dateLabel: "01.01.2027" },
    ]);

    assert.deepEqual(event.partners, []);
});

test("event catalog normalizes and freezes partner metadata", () => {
    const [event] = createEventCatalog([
        {
            id: "partnered-event",
            title: "Partnered event",
            dateLabel: "01.01.2027",
            partners: [{ id: "  example-partner ", name: "  Example Partner  " }],
        },
    ]);

    assert.deepEqual(event.partners, [{ id: "example-partner", name: "Example Partner" }]);
    assert.equal(Object.isFrozen(event.partners), true);
    assert.equal(Object.isFrozen(event.partners[0]), true);
});

test("event catalog rejects invalid, unnamed and duplicate event partners", () => {
    const base = { id: "sample", title: "Sample", dateLabel: "01.01.2027" };

    assert.throws(
        () => createEventCatalog([{ ...base, partners: "not-an-array" }]),
        /partners must be an array/,
    );
    assert.throws(
        () => createEventCatalog([{ ...base, partners: [{ id: "../bad", name: "Partner" }] }]),
        /invalid partner id/,
    );
    assert.throws(
        () => createEventCatalog([{ ...base, partners: [{ id: "partner", name: " " }] }]),
        /missing a name/,
    );
    assert.throws(
        () =>
            createEventCatalog([
                {
                    ...base,
                    partners: [
                        { id: "partner", name: "First" },
                        { id: "partner", name: "Second" },
                    ],
                },
            ]),
        /duplicate partner id/,
    );
});
