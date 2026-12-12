import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const projectRoot = new URL("../", import.meta.url);

function readProjectFile(path) {
    return readFileSync(new URL(path, projectRoot), "utf8");
}

function readFunction(source, name) {
    const declaration = new RegExp("function " + name + "\\([^)]*\\)\\s*\\{");
    const match = declaration.exec(source);
    assert.ok(match, name + " must be declared");

    const start = match.index;
    const openBrace = source.indexOf("{", start);
    let depth = 0;

    for (let index = openBrace; index < source.length; index += 1) {
        if (source[index] === "{") depth += 1;
        if (source[index] === "}") depth -= 1;
        if (depth === 0) return source.slice(start, index + 1);
    }

    assert.fail(name + " must have a balanced function body");
}

const app = readProjectFile("src/App.vue");
const eventsPage = readProjectFile("src/components/EventsPage.vue");
const nominationsPage = readProjectFile("src/components/NominationsPage.vue");

test("pages kept alive by v-show manage their own route-specific timers", () => {
    assert.match(app, /<EventsPage v-show=/);
    assert.match(app, /<NominationsPage v-show=/);
    assert.match(nominationsPage, /window\.addEventListener\("hashchange", syncPageTimers\)/);
    assert.match(nominationsPage, /window\.removeEventListener\("hashchange", syncPageTimers\)/);
    assert.match(nominationsPage, /window\.addEventListener\("pageshow", syncPageTimers\)/);
    assert.match(nominationsPage, /window\.removeEventListener\("pageshow", syncPageTimers\)/);
});

test("nominations timers stop outside the nominations route and resume on return", () => {
    const stopPageTimers = readFunction(nominationsPage, "stopPageTimers");
    const syncPageTimers = readFunction(nominationsPage, "syncPageTimers");

    assert.match(stopPageTimers, /clearInterval\(countdownInterval\)/);
    assert.match(stopPageTimers, /countdownInterval = null/);
    assert.match(syncPageTimers, /getCurrentPage\(\) !== "nominations"/);
    assert.match(syncPageTimers, /stopPageTimers\(\)/);
    assert.match(syncPageTimers, /if \(countdownInterval === null\)/);
});

test("shared carousel reschedules only for the visible page", () => {
    const carousel = readProjectFile("src/components/AutoCarousel.vue");
    const schedule = readFunction(carousel, "schedule");
    assert.match(nominationsPage, /<AutoCarousel[^>]*page="nominations"/);
    assert.match(schedule, /clearTimeout\(timer\)/);
    assert.match(schedule, /!document\.hidden && getCurrentPage\(\) === props\.page/);
    assert.match(schedule, /setTimeout\(\(\) => move\(1\), 7000\)/);
    assert.match(carousel, /addEventListener\(APP_EVENTS\.menuPage, schedule\)/);
    assert.match(carousel, /removeEventListener\(APP_EVENTS\.menuPage, schedule\)/);
});

test("events expiry timeout is not scheduled while another page is active", () => {
    const updateClock = readFunction(eventsPage, "updateClock");

    assert.match(updateClock, /getCurrentPage\(\) === "events"/);
    assert.match(updateClock, /scheduleNextExpiry\(\)/);
    assert.match(updateClock, /clearExpiryTimeout\(\)/);
});
