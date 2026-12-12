import assert from "node:assert/strict";
import test from "node:test";
import { NOMINATION_DEFINITIONS } from "../js/nominations/database/definitions.js";
import { NOMINEES, compareNames, nomineeById } from "../js/nominations/database/nominees.js";
import { validateNominationDatabase } from "../js/nominations/database/validate.js";
import { createNominationModel } from "../js/nominations/model.js";
import { createNominationState } from "../js/nominations/state.js";
import { sortCarouselNominations } from "../js/nominations/presentation.js";
import { getCountdownParts } from "../js/countdown.js";

const model = createNominationModel({ nomineeById, compareNames });

test("the published nominee catalogue and rules are valid", () => {
    assert.equal(validateNominationDatabase(NOMINEES, NOMINATION_DEFINITIONS), true);
    assert.equal(new Set(NOMINEES.map((person) => person.id)).size, NOMINEES.length);
});

test("vamorii is available in the female pool and is nominated in CREATOR", () => {
    const vamorii = nomineeById.get("vamorii");
    assert.ok(vamorii);
    assert.equal(vamorii.name, "vamorii");
    assert.equal(vamorii.gender, "F");

    const publishedNomineeIds = NOMINATION_DEFINITIONS.flatMap((nomination) => [
        ...(nomination.nomineeIds || []),
        ...(nomination.duoPairs || []).flatMap((pair) => [pair.firstId, pair.secondId]),
    ]);
    assert.equal(publishedNomineeIds.includes("vamorii"), true);
    assert.deepEqual(
        NOMINATION_DEFINITIONS.find((item) => item.id === "creator")?.nomineeIds.includes(
            "vamorii",
        ),
        true,
    );
});

test("featured SQUASH nominations use their updated titles", () => {
    assert.equal(
        NOMINATION_DEFINITIONS.find((item) => item.id === "pumpkin-king")?.title,
        "PUMPKING",
    );
    assert.equal(
        NOMINATION_DEFINITIONS.find((item) => item.id === "pumpkin-queen")?.title,
        "PUMPQUEEN",
    );
});

test("new nomination titles and nominee rules are correct", () => {
    const expected = {
        nerd: ["dlv1190", "fridayisyourday", "otorgy", "vale"],
        geek: ["burgomister", "fridayisyourday", "holydark", "isada", "otorgy", "theriazon"],
        gamer: ["burgomister", "dlv1190", "theriazon"],
        creator: ["burgomister", "cyathere", "fridayisyourday", "holydark", "vamorii"],
        gnil: ["burgomister", "dlv1190", "fridayisyourday", "otorgy"],
        mit: ["burgomister-dacha", "isada-birthday", "kemerovo-dumplings", "loft", "halloween"],
        mem: ["a-vy-verite", "metaverse", "slenderman-mansion", "tadc-voiceover", "ip-picked"],
        mog: ["cyathere", "dlv1190", "holydark"],
        "legend-of-the-year": ["isada", "theriazon", "tr1ckl", "vale", "yaarbuzik"],
    };
    const expectedTitles = {
        nerd: "NERD ГОДА",
        geek: "GEEK ГОДА",
        gamer: "GAMER ГОДА",
        creator: "CREATOR ГОДА",
        gnil: "ГНИЛЬ ГОДА",
        mit: "МИТ ГОДА",
        mem: "МЕМ ГОДА",
        mog: "MOGGER ГОДА",
        "legend-of-the-year": "ЛЕГЕНДА ГОДА",
    };

    for (const [id, nomineeIds] of Object.entries(expected)) {
        const nomination = NOMINATION_DEFINITIONS.find((item) => item.id === id);
        assert.ok(nomination, id + " is present");
        assert.deepEqual(nomination.nomineeIds, nomineeIds, id + " nominee order");
        assert.equal(nomination.title, expectedTitles[id], id + " title");
        assert.equal(nomination.type, ["mit", "mem"].includes(id) ? "image" : "individual");
        assert.equal(nomination.gender, ["mit", "mem"].includes(id) ? "I" : undefined);
        assert.deepEqual(
            nomination.nomineeIds
                .map((nomineeId) => nomineeById.get(nomineeId))
                .sort(compareNames)
                .map((person) => person.id),
            nomineeIds,
            id + " is alphabetically sorted",
        );
    }

    assert.equal(NOMINATION_DEFINITIONS.length, 14);
});

test("LEGEND OF THE YEAR accepts the approved F/M nominee pool and common-pool additions", () => {
    const nomination = NOMINATION_DEFINITIONS.find((item) => item.id === "legend-of-the-year");
    const state = createNominationState().find((item) => item.id === "legend-of-the-year");

    assert.ok(nomination);
    assert.equal(nomination.title, "ЛЕГЕНДА ГОДА");
    assert.equal(nomination.type, "individual");
    assert.equal(nomination.gender, undefined);
    assert.deepEqual(nomination.nomineeIds, ["isada", "theriazon", "tr1ckl", "vale", "yaarbuzik"]);
    assert.deepEqual(
        nomination.nomineeIds.map((id) => nomineeById.get(id)).map((person) => person.gender),
        ["M", "M", "M", "F", "M"],
    );

    state.selectedFromPoolId = "vale";
    assert.equal(model.nominationHasVote(state), true);
    assert.deepEqual(model.buildBallotPayload([state]).nominations[0].selection, {
        kind: "nominee",
        nomineeId: "vale",
        nomineeName: "Vale",
        addedFromCommonPool: true,
    });
});

test("carousel nominations are grouped and alphabetized by Russian title order", () => {
    const nominations = createNominationState();
    const originalCarouselIds = nominations.slice(2).map((nomination) => nomination.id);
    const sortedCarousel = sortCarouselNominations(nominations.slice(2));

    assert.deepEqual(
        sortedCarousel.map((nomination) => nomination.id),
        [
            "gnil",
            "legend-of-the-year",
            "creator",
            "duo-of-the-year",
            "gamer",
            "geek",
            "mog",
            "nerd",
            "nextgen",
            "mem",
            "mit",
            "drip-of-the-year",
        ],
    );
    assert.ok(sortedCarousel.slice(0, 9).every((nomination) => nomination.gender !== "I"));
    assert.ok(sortedCarousel.slice(9).every((nomination) => nomination.gender === "I"));
    assert.deepEqual(
        nominations.slice(2).map((nomination) => nomination.id),
        originalCarouselIds,
        "sorting the carousel must not mutate ballot nomination order",
    );
});

test("approved descriptions are present for all nominations", () => {
    const expectedDescriptions = {
        "pumpkin-king": "Тыква высшего сорта",
        "pumpkin-queen": "Тыква высшего сорта",
        "duo-of-the-year": "Самый культовый дуэт этого года",
        "drip-of-the-year": "Образ, что сиял ярче всех",
        nextgen: "Лучше всего прижившаяся молодая тыква",
        nerd: "Тыква, что своей духотой усыпляла других больше всего",
        geek: "Тыква, чьё увлечение уже переросло в зависимость",
        gamer: "Тыква, которой действительно стоило бы потрогать траву",
        creator: "Тыква, творения которой слаще других пирогов",
        gnil: "Самая прогнившая тыква этого сезона",
        mit: "Встреча, ставшая главным событием года",
        mem: "Мем, что стал лучшим за год, возможно, к сожалению",
        mog: "Тыква, что моггала остальных, даже не пытаясь",
        "legend-of-the-year": "Тыква, чьи приключения стали легендами этого года",
    };
    const state = createNominationState();

    for (const [id, description] of Object.entries(expectedDescriptions)) {
        const nomination = NOMINATION_DEFINITIONS.find((item) => item.id === id);
        const stateNomination = state.find((item) => item.id === id);
        assert.equal(nomination?.description, description, id + " description");
        assert.equal(stateNomination?.description, description, id + " state description");
    }

    assert.equal(NOMINATION_DEFINITIONS.length, 14);
    assert.equal(NOMINATION_DEFINITIONS.filter((nomination) => nomination.description).length, 14);
});

test("new image nominees have square-image catalogue entries", () => {
    const imageNomineeIds = [
        "halloween",
        "isada-birthday",
        "loft",
        "kemerovo-dumplings",
        "burgomister-dacha",
        "slenderman-mansion",
        "a-vy-verite",
        "tadc-voiceover",
        "metaverse",
        "ip-picked",
    ];
    for (const id of imageNomineeIds) {
        const nominee = nomineeById.get(id);
        assert.ok(nominee, id + " exists");
        assert.equal(nominee.gender, "I");
        assert.ok(nominee.avatar.includes("/nominees/" + id + ".webp"));
    }
});

test("nomination state is independent between widget instances", () => {
    const first = createNominationState();
    const second = createNominationState();
    assert.notEqual(first, second);
    assert.notEqual(first[0].nomineeIds, second[0].nomineeIds);
    assert.equal(first[0].selectedId, null);
    assert.equal(second[0].selectedId, null);
});

test("DUO choices resolve known people and preserve the selected pair", () => {
    const duo = NOMINATION_DEFINITIONS.find((item) => item.type === "duo");
    const pairs = model.getDuoPairs(duo);
    assert.equal(pairs.length, duo.duoPairs.length);
    assert.ok(pairs.every((pair) => pair.first && pair.second));
    assert.equal(model.selectedDuo({ ...duo, selectedPairId: pairs[0].id }).id, pairs[0].id);
    assert.equal(model.selectedDuo({ ...duo, selectedPairId: "missing" }), null);
});

test("a complete local ballot contains a valid selection for every category", () => {
    const nominations = createNominationState();
    for (const nomination of nominations) {
        if (nomination.type === "duo") {
            nomination.selectedPairId = nomination.duoPairs[0].id;
        } else if (nomination.type === "image") {
            nomination.suggestionMode = "voted";
            nomination.suggestedText = "test suggestion";
        } else {
            nomination.selectedId = nomination.nomineeIds[0];
        }
    }
    assert.equal(model.isBallotComplete(nominations), true);
    const ballot = model.buildBallotPayload(nominations);
    assert.equal(ballot.nominations.length, NOMINATION_DEFINITIONS.length);
    assert.ok(ballot.nominations.every((item) => item.selection !== null));
    assert.equal(model.buildNominationSnapshot(nominations).length, NOMINATION_DEFINITIONS.length);
});

test("an invalid nominee ID cannot complete a nomination", () => {
    const nominations = createNominationState();
    nominations[0].selectedId = "not-in-the-catalogue";
    assert.equal(model.isBallotComplete(nominations), false);
});

test("countdown splits time into days, hours, and minutes without seconds", () => {
    const target = 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000 + 15 * 60 * 1000;
    assert.deepEqual(getCountdownParts(target, 0), {
        days: 1,
        hours: 2,
        minutes: 15,
        finished: false,
    });
});

test("countdown clamps after the deadline", () => {
    assert.deepEqual(getCountdownParts(100, 101), {
        days: 0,
        hours: 0,
        minutes: 0,
        finished: true,
    });
});
