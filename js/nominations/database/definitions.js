/* Eligibility rules for each published nomination. Runtime selections live in state.js. */
import { NOMINEES } from "./nominees.js";
import { validateNominationDatabase } from "./validate.js";

const NOMINATION_RECORDS = [
    {
        id: "pumpkin-king",
        title: "PUMPKING",
        description: "Тыква высшего сорта",
        type: "individual",
        gender: "M",
        nomineeIds: ["burgomister", "dlv1190", "isada", "otorgy"],
    },
    {
        id: "pumpkin-queen",
        title: "PUMPQUEEN",
        description: "Тыква высшего сорта",
        type: "individual",
        gender: "F",
        nomineeIds: ["vale", "holydark", "cyathere"],
    },
    {
        id: "duo-of-the-year",
        title: "DUO ГОДА",
        description: "Самый культовый дуэт этого года",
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
            { id: "isada-tr1ckl", firstId: "isada", secondId: "tr1ckl" },
            { id: "vale-theriazon", firstId: "vale", secondId: "theriazon" },
        ],
    },
    {
        id: "drip-of-the-year",
        title: "DRIP ГОДА",
        description: "Образ, что сиял ярче всех",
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
        description: "Лучше всего прижившаяся молодая тыква",
        type: "fixed",
        nomineeIds: ["tr1ckl", "theriazon", "fork", "yaarbuzik"],
    },
    {
        id: "nerd",
        title: "NERD ГОДА",
        description: "Тыква, что своей духотой усыпляла других больше всего",
        type: "individual",
        nomineeIds: ["dlv1190", "fridayisyourday", "otorgy", "vale"],
    },
    {
        id: "geek",
        title: "GEEK ГОДА",
        description: "Тыква, чьё увлечение уже переросло в зависимость",
        type: "individual",
        nomineeIds: ["burgomister", "fridayisyourday", "holydark", "isada", "otorgy", "theriazon"],
    },
    {
        id: "gamer",
        title: "GAMER ГОДА",
        description: "Тыква, которой действительно стоило бы потрогать траву",
        type: "individual",
        nomineeIds: ["burgomister", "dlv1190", "theriazon"],
    },
    {
        id: "creator",
        title: "CREATOR ГОДА",
        description: "Тыква, творения которой слаще других пирогов",
        type: "individual",
        nomineeIds: ["burgomister", "cyathere", "fridayisyourday", "holydark", "vamorii"],
    },
    {
        id: "gnil",
        title: "ГНИЛЬ ГОДА",
        description: "Самая прогнившая тыква этого сезона",
        type: "individual",
        nomineeIds: ["burgomister", "dlv1190", "fridayisyourday", "otorgy"],
    },
    {
        id: "mit",
        title: "МИТ ГОДА",
        description: "Встреча, ставшая главным событием года",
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
        description: "Мем, что стал лучшим за год, возможно, к сожалению",
        type: "image",
        gender: "I",
        nomineeIds: [
            "a-vy-verite",
            "metaverse",
            "slenderman-mansion",
            "tadc-voiceover",
            "ip-picked",
        ],
    },
    {
        id: "mog",
        title: "MOGGER ГОДА",
        description: "Тыква, что моггала остальных, даже не пытаясь",
        type: "individual",
        nomineeIds: ["cyathere", "dlv1190", "holydark"],
    },
    {
        id: "legend-of-the-year",
        title: "ЛЕГЕНДА ГОДА",
        description: "Тыква, чьи приключения стали легендами этого года",
        type: "individual",
        nomineeIds: ["isada", "theriazon", "tr1ckl", "vale", "yaarbuzik"],
    },
];

export const NOMINATION_DEFINITIONS = Object.freeze(
    NOMINATION_RECORDS.map((nomination) =>
        Object.freeze({
            ...nomination,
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
