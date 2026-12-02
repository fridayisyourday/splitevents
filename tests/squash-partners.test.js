import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SQUASH_PARTNERS } from "../js/nominations/partners.js";

test("SQUASH partners use the four uploaded ImageKit asset IDs and their destinations", () => {
    assert.deepEqual(SQUASH_PARTNERS, [
        { id: "vvt", name: "VVT", url: "https://t.me/+u4uUOjTFUEBkZTNi" },
        { id: "pp", name: "PP", url: "https://discord.gg/pv7baV2Cc" },
        { id: "ts", name: "TS", url: "https://t.me/thesplitcompany" },
        { id: "vr", name: "Vamorii", url: "https://t.me/vamorii0" },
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
    assert.match(
        squashPage,
        /<div\s+v-for="partner in SQUASH_PARTNERS"[\s\S]*?role="listitem"[\s\S]*?<a[\s\S]*?:href="partner\.url"[\s\S]*?target="_blank"[\s\S]*?rel="noopener noreferrer"/,
    );
    assert.match(squashPage, /getPartnerLogoUrl/);
    assert.match(squashPage, /markSquashPartnerLogoFailed/);
    assert.match(squashCss, /\.squash-partner-logo\s*\{/);
});
