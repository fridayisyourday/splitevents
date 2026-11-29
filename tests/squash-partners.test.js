import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SQUASH_PARTNERS } from "../js/nominations/partners.js";

test("SQUASH partners use the three uploaded ImageKit asset IDs", () => {
    assert.deepEqual(SQUASH_PARTNERS, [
        { id: "vvt", name: "VVT" },
        { id: "pp", name: "PP" },
        { id: "ts", name: "TS" },
    ]);
    assert.ok(Object.isFrozen(SQUASH_PARTNERS));
    assert.ok(SQUASH_PARTNERS.every((partner) => Object.isFrozen(partner)));
});

test("partner logos render in the SQUASH page slots, never on event cards", () => {
    const eventsPage = readFileSync(
        new URL("../src/components/EventsPage.vue", import.meta.url),
        "utf8",
    );
    const squashPage = readFileSync(
        new URL("../src/components/NominationsPage.vue", import.meta.url),
        "utf8",
    );
    const squashCss = readFileSync(new URL("../css/squash.css", import.meta.url), "utf8");

    assert.doesNotMatch(eventsPage, /event-card-partner|partnerLogo|совместно с/);
    assert.match(squashPage, /class="squash-partners-logos"/);
    assert.match(squashPage, /v-for="partner in SQUASH_PARTNERS"/);
    assert.match(squashPage, /getPartnerLogoUrl/);
    assert.match(squashPage, /markSquashPartnerLogoFailed/);
    assert.match(squashCss, /\.squash-partner-logo\s*\{/);
});
