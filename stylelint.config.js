export default {
    extends: ["stylelint-config-recommended"],
    rules: {
        // These files intentionally use ordered override layers for their CSS cascade.
        "no-descending-specificity": null,
        "no-duplicate-selectors": null,
    },
};
