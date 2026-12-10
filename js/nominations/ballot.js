import { NOMINATION_DEFINITIONS } from "./database/definitions.js";
import { nomineeById } from "./database/nominees.js";

export const VOTE_CLOSES_AT = Date.parse("2026-12-20T00:00:00+03:00");
export const VOTE_EVENT = "squash-award-2026";

export function canonicalBallot(entries) {
    if (!Array.isArray(entries) || entries.length !== NOMINATION_DEFINITIONS.length) return null;
    const byId = new Map(entries.map((entry) => [entry?.id, entry?.selection]));
    const votes = [];
    for (const nomination of NOMINATION_DEFINITIONS) {
        const selection = byId.get(nomination.id);
        if (!selection) return null;
        let kind, value;
        if (nomination.type === "duo") {
            if (!nomination.duoPairs.some((pair) => pair.id === selection.pairId)) return null;
            kind = "pair";
            value = selection.pairId;
        } else if (nomination.type === "image" && selection.kind === "suggestion") {
            value = typeof selection.value === "string" ? selection.value.trim() : "";
            if (!value || value.length > 80) return null;
            kind = "suggestion";
        } else {
            const person = nomineeById.get(selection.nomineeId);
            if (
                selection.kind !== "nominee" ||
                !person ||
                (nomination.gender && person.gender !== nomination.gender)
            )
                return null;
            if (
                !nomination.nomineeIds.includes(person.id) &&
                (nomination.type !== "individual" || person.gender === "I")
            )
                return null;
            kind = "nominee";
            value = person.id;
        }
        votes.push({ id: nomination.id, kind, value });
    }
    return votes;
}

export function restoreVotes(nominations, votes) {
    const byId = new Map(votes.map((v) => [v.id, v]));
    for (const n of nominations) {
        const vote = byId.get(n.id);
        if (!vote) continue;
        if (vote.kind === "pair") n.selectedPairId = vote.value;
        if (vote.kind === "nominee") {
            n.selectedId = vote.value;
            if (n.type === "individual")
                n.selectedFromPoolId = n.nomineeIds.includes(vote.value) ? null : vote.value;
        }
        if (vote.kind === "suggestion") {
            n.suggestedText = n.suggestionDraft = vote.value;
            n.suggestionMode = "voted";
        }
    }
}
