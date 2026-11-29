/* Published events live here. Every record uses the shared event-card template. */
const EVENT_RECORDS = [
    {
        id: "squash-award-2026",
        title: "SQUASH!",
        dateLabel: "20.12.2026",
        // The countdown runs until the end of December 20 in the visitor's local time.
        endsAt: "2026-12-20T23:59:59",
        description: "squash 2026 - главная премия ρumρkin ρie.",
        partners: [
            { id: "vvt", name: "VVT" },
            { id: "pp", name: "PP" },
            { id: "ts", name: "TS" },
        ],
        actionLabel: "Принять участие",
    },

    /*
     * Чтобы добавить ещё одно событие, поставьте запятую после предыдущего
     * объекта и добавьте новую запись с уникальным id.
     *
     * {
     *     id: "new-event-2027",
     *     title: "НАЗВАНИЕ",
     *     dateLabel: "ДД.ММ.ГГГГ",
     *     endsAt: "2027-12-31T23:59:59",
     *     description: "описание события",
     *     actionLabel: "Принять участие"
     * }
     */
];

export function createEventCatalog(records) {
    const seenIds = new Set();

    return Object.freeze(
        records.map((event, index) => {
            if (!event || typeof event !== "object") {
                throw new TypeError(`SplitEvents: event at index ${index} is not an object.`);
            }

            const id = typeof event.id === "string" ? event.id.trim() : "";
            if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
                throw new Error(
                    `SplitEvents: invalid event id at index ${index}. Use lowercase latin letters, numbers and hyphens.`,
                );
            }
            if (seenIds.has(id)) {
                throw new Error(
                    `SplitEvents: duplicate event id "${id}". Every event must have a unique id.`,
                );
            }
            seenIds.add(id);

            if (typeof event.title !== "string" || !event.title.trim()) {
                throw new Error(`SplitEvents: event "${id}" is missing a title.`);
            }
            if (typeof event.dateLabel !== "string" || !event.dateLabel.trim()) {
                throw new Error(`SplitEvents: event "${id}" is missing a date label.`);
            }

            if (event.endsAt && !Number.isFinite(new Date(event.endsAt).getTime())) {
                throw new Error(`SplitEvents: event "${id}" has an invalid endsAt date.`);
            }

            const partners = event.partners === undefined ? [] : event.partners;
            if (!Array.isArray(partners)) {
                throw new Error(`SplitEvents: event "${id}" partners must be an array.`);
            }

            const seenPartnerIds = new Set();
            const normalizedPartners = partners.map((partner, partnerIndex) => {
                if (!partner || typeof partner !== "object" || Array.isArray(partner)) {
                    throw new TypeError(
                        `SplitEvents: partner at index ${partnerIndex} in event "${id}" is not an object.`,
                    );
                }

                const partnerId =
                    typeof partner.id === "string" ? partner.id.trim().toLowerCase() : "";
                const partnerName = typeof partner.name === "string" ? partner.name.trim() : "";

                if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(partnerId)) {
                    throw new Error(
                        `SplitEvents: event "${id}" has an invalid partner id at index ${partnerIndex}.`,
                    );
                }
                if (!partnerName) {
                    throw new Error(
                        `SplitEvents: partner "${partnerId}" in event "${id}" is missing a name.`,
                    );
                }
                if (seenPartnerIds.has(partnerId)) {
                    throw new Error(
                        `SplitEvents: duplicate partner id "${partnerId}" in event "${id}".`,
                    );
                }

                seenPartnerIds.add(partnerId);
                return Object.freeze({ id: partnerId, name: partnerName });
            });

            return Object.freeze({ ...event, id, partners: Object.freeze(normalizedPartners) });
        }),
    );
}

export const EVENTS = createEventCatalog(EVENT_RECORDS);
