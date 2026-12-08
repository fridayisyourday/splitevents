import { onBeforeUnmount, onMounted } from "vue";
import { getCurrentPage } from "../js/navigation.js";

// Pages stay mounted under v-show. Cancel obsolete loads even on user-to-user navigation.
export function useRouteRequest(page, load) {
    let controller;

    function sync() {
        controller?.abort();
        controller = null;
        if (getCurrentPage() !== page) return;
        controller = new AbortController();
        void load(controller.signal);
    }

    onMounted(() => {
        window.addEventListener("hashchange", sync);
        sync();
    });
    onBeforeUnmount(() => {
        window.removeEventListener("hashchange", sync);
        controller?.abort();
    });
}
