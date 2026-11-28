import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { APP_EVENTS } from "../js/app-events.js";

const projectRoot = new URL("../", import.meta.url);

const EXPECTED_EVENTS = {
    menuState: "splitevents:menu-state",
    menuCommand: "splitevents:menu-command",
    menuBadge: "splitevents:menu-badge",
    menuPage: "splitevents:menu-page",
    rerender: "splitevents:rerender",
    notification: "splitevents:notification",
};

test("application event names live in one immutable contract", () => {
    assert.deepEqual(APP_EVENTS, EXPECTED_EVENTS);
    assert.equal(Object.isFrozen(APP_EVENTS), true);
});

test("Vue components and notification helpers use the shared event contract", () => {
    const contracts = {
        "src/App.vue": ["menuState", "menuCommand", "menuPage", "rerender"],
        "src/components/AppHeader.vue": [
            "menuState",
            "menuCommand",
            "menuBadge",
            "menuPage",
            "rerender",
        ],
        "src/components/EventsPage.vue": ["menuBadge", "rerender"],
        "src/components/ServersPage.vue": ["menuPage"],
        "src/components/NotificationRegion.vue": ["notification"],
        "js/notifications.js": ["notification"],
    };

    for (const [path, eventNames] of Object.entries(contracts)) {
        const source = readFileSync(new URL(path, projectRoot), "utf8");
        assert.doesNotMatch(source, /["']splitevents:/, path + " must not duplicate event names");

        for (const eventName of eventNames) {
            assert.ok(
                source.includes("APP_EVENTS." + eventName),
                path + " must use APP_EVENTS." + eventName,
            );
        }
    }
});
