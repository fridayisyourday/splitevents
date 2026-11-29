/* Eligibility rules for each published nomination. Runtime selections live in state.js. */
import { NOMINEES } from "./nominees.js";
import { validateNominationDatabase } from "./validate.js";

const DEFAULT_NOMINATION_DESCRIPTION = "описание номинации скоро!";

const NOMINATION_RECORDS = [
    {
        id: "pumpkin-king",
        title: "PUMPKING",
        type: "individual",
        gender: "M",
        nomineeIds: ["burgomister", "dlv1190", "fridayisyourday", "otorgy"],
    },
    {
        id: "pumpkin-queen",
        title: "PUMPQUEEN",
        type: "individual",
        gender: "F",
        nomineeIds: ["vale", "holydark", "cyathere"],
    },
    {
        id: "duo-of-the-year",
        title: "DUO ГОДА",
        type: "duo",
        duoPairs: [
            {
                id: "burgomister-fridayisyourday",
                firstId: "burgomister",
                secondId: "fridayisyourday",
            },
            { id: "burgomister-holydark", firstId: "burgomister", secondId: "holydark" },
            { id: "burgomister-skatpoint", firstId: "burgomister", secondId: "skatpoint" },
            { id: "dlv1190-yaarbuzik", firstId: "dlv1190", secondId: "yaarbuzik" },
            { id: "holydark-fridayisyourday", firstId: "holydark", secondId: "fridayisyourday" },
            { id: "holydark-otorgy", firstId: "holydark", secondId: "otorgy" },
        ],
    },
    {
        id: "drip-of-the-year",
        title: "DRIP ГОДА",
        type: "image",
        gender: "I",
        nomineeIds: [
            "backrooms",
            "burgomister-42",
            "don-burger",
            "fridayisyourday-42",
            "windigo",
            "misterion",
            "shalker",
        ],
    },
    {
        id: "nextgen",
        title: "NEXTGEN",
        type: "fixed",
        nomineeIds: ["tr1ckl", "theriazon", "fork", "yaarbuzik"],
    },
    {
        id: "nerd",
        title: "NERD ГОДА",
        type: "individual",
        nomineeIds: ["dlv1190", "fridayisyourday", "otorgy", "vale"],
    },
    {
        id: "geek",
        title: "GEEK ГОДА",
        type: "individual",
        nomineeIds: ["burgomister", "fridayisyourday", "holydark", "otorgy", "theriazon"],
    },
    {
        id: "gamer",
        title: "GAMER ГОДА",
        type: "individual",
        nomineeIds: ["burgomister", "dlv1190", "theriazon"],
    },
    {
        id: "creator",
        title: "CREATOR ГОДА",
        type: "individual",
        nomineeIds: ["burgomister", "cyathere", "fridayisyourday", "holydark", "vamorii"],
    },
    {
        id: "gnil",
        title: "ГНИЛЬ ГОДА",
        type: "individual",
        nomineeIds: ["burgomister", "dlv1190", "fridayisyourday", "otorgy", "tr1ckl"],
    },
    {
        id: "mit",
        title: "МИТ ГОДА",
        type: "image",
        gender: "I",
        nomineeIds: [
            "burgomister-dacha",
            "isada-birthday",
            "kemerovo-dumplings",
            "loft",
            "halloween",
        ],
    },
    {
        id: "mem",
        title: "МЕМ ГОДА",
        type: "image",
        gender: "I",
        nomineeIds: [
            "ip-picked",
            "a-vy-verite",
            "metaverse",
            "slenderman-mansion",
            "tadc-voiceover",
        ],
    },
    {
        id: "mog",
        title: "MOGGER ГОДА",
        type: "individual",
        nomineeIds: ["cyathere", "dlv1190", "holydark"],
    },
];

export const NOMINATION_DEFINITIONS = Object.freeze(
    NOMINATION_RECORDS.map((nomination) =>
        Object.freeze({
            ...nomination,
            description: nomination.description || DEFAULT_NOMINATION_DESCRIPTION,
            nomineeIds: nomination.nomineeIds
                ? Object.freeze([...nomination.nomineeIds])
                : undefined,
            duoPairs: nomination.duoPairs
                ? Object.freeze(nomination.duoPairs.map((pair) => Object.freeze({ ...pair })))
                : undefined,
        }),
    ),
);

validateNominationDatabase(NOMINEES, NOMINATION_DEFINITIONS);
