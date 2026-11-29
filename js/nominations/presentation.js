/* Presentation ordering for the nominations carousel. */
const nominationTitleCollator = new Intl.Collator("ru", {
    sensitivity: "base",
});

export function sortCarouselNominations(nominations) {
    if (!Array.isArray(nominations)) return [];

    return [...nominations].sort((first, second) => {
        const firstGroup = first.gender === "I" ? 1 : 0;
        const secondGroup = second.gender === "I" ? 1 : 0;

        return (
            firstGroup - secondGroup ||
            nominationTitleCollator.compare(first.title || "", second.title || "")
        );
    });
}
