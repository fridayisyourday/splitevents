<script setup>
    import { computed, ref, onMounted, onBeforeUnmount } from "vue";
    import { getCurrentPage, getPageHash } from "../../js/navigation.js";
    import { APP_EVENTS } from "../../js/app-events.js";
    import { EVENTS } from "../../js/events/data.js";
    import { getActiveEventsCount } from "../../js/events/active-state.js";
    import { getHiddenEventIds } from "../../js/events/hidden-state.js";
    import { getTelegramUserId } from "../../js/telegram.js";
    import { getEventMobileCoverUrl, getEventCoverUrl } from "../../js/media.js";
    import { SERVERS } from "../../js/servers/data.js";

    const squash = EVENTS.find((event) => event.id === "squash-award-2026");
    const server = SERVERS.find((item) => item.id === "technocracy");
    const cards = [
        {
            page: "events",
            title: "SQUASH!",
            description: "главная премия ρumρkin ρie",
            action: "к событиям",
            image: getEventMobileCoverUrl(squash?.id),
            fallback: getEventCoverUrl(squash?.id),
        },
        {
            page: "servers",
            title: "TECHNOCRACY",
            description: "сервер Minecraft от Burgomister",
            action: "к серверам",
            image: server?.banner,
            fallback: server?.gallery?.[0],
        },
        {
            page: "profile",
            title: "ВСЕМ ПРИВЕТ!",
            description: "теперь у нас есть собственное приложение. начни со своего профиля!",
            action: "настроить профиль",
        },
    ];
    const failed = ref(new Set());
    function artwork(card) {
        return [card.image, card.fallback].find((url) => url && !failed.value.has(url));
    }
    const showAward = ref(true);
    const slides = computed(() => (showAward.value ? cards : cards.slice(1)));
    const active = ref("events");
    const index = computed(() => slides.value.findIndex((card) => card.page === active.value));
    const reverse = ref(false);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const paused = ref(motion.matches);
    let timer, expiry, start;
    let menuOpen = false;
    let reading = false;

    function schedule() {
        window.clearTimeout(timer);
        if (
            !paused.value &&
            !reading &&
            !menuOpen &&
            !document.hidden &&
            getCurrentPage() === "home" &&
            !start
        ) {
            timer = window.setTimeout(() => move(1), 7000);
        }
    }
    function move(step) {
        if (step) reading = false;
        reverse.value = step < 0;
        const list = slides.value;
        active.value = list[(index.value + step + list.length) % list.length].page;
        schedule();
    }
    function sync() {
        window.clearTimeout(expiry);
        if (getCurrentPage() === "home" && !document.hidden) {
            const now = Date.now();
            showAward.value = Boolean(
                squash &&
                getActiveEventsCount([squash], getHiddenEventIds(getTelegramUserId()), now),
            );
            if (index.value < 0) {
                reading = false;
                active.value = slides.value[0].page;
            }
            if (showAward.value && squash.endsAt)
                expiry = window.setTimeout(
                    sync,
                    Math.min(Date.parse(squash.endsAt) - now, 2147483647),
                );
        }
        schedule();
    }
    function onMenu(event) {
        menuOpen = event.detail.open;
        schedule();
    }
    function setReading(value) {
        reading = value;
        schedule();
    }
    function toggle() {
        paused.value = !paused.value;
        schedule();
    }
    function onMotion() {
        paused.value = motion.matches;
        schedule();
    }
    function touchStart(event) {
        start = event.touches.length === 1 ? event.touches[0] : null;
        schedule();
    }
    function touchEnd(event) {
        const end = event.changedTouches[0];
        const origin = start;
        start = null;
        if (origin && event.type === "touchend") {
            const dx = end.clientX - origin.clientX;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(end.clientY - origin.clientY)) {
                if (event.cancelable) event.preventDefault();
                move(dx < 0 ? 1 : -1);
                return;
            }
        }
        schedule();
    }

    onMounted(() => {
        sync();
        window.addEventListener(APP_EVENTS.menuPage, sync);
        window.addEventListener(APP_EVENTS.menuState, onMenu);
        document.addEventListener("visibilitychange", sync);
        motion.addEventListener("change", onMotion);
    });
    onBeforeUnmount(() => {
        window.clearTimeout(timer);
        window.clearTimeout(expiry);
        window.removeEventListener(APP_EVENTS.menuPage, sync);
        window.removeEventListener(APP_EVENTS.menuState, onMenu);
        document.removeEventListener("visibilitychange", sync);
        motion.removeEventListener("change", onMotion);
    });
</script>

<template>
    <section id="home-page" class="page-view" aria-label="Главная страница">
        <div class="section-page home-page">
            <div class="section-page-content home-page-content page-container">
                <div
                    class="section-page-body home-page-body"
                    role="region"
                    aria-roledescription="карусель"
                    aria-label="Главное"
                    @keydown.left.prevent="move(-1)"
                    @keydown.right.prevent="move(1)"
                >
                    <div
                        class="home-stage"
                        :class="{ 'home-stage--reverse': reverse }"
                        @touchstart.passive="touchStart"
                        @touchend="touchEnd"
                        @touchcancel="touchEnd"
                    >
                        <Transition v-for="card in slides" :key="card.page" name="home-slide">
                            <article
                                v-show="active === card.page"
                                class="home-card"
                                :class="'home-card--' + card.page"
                                :inert="active !== card.page"
                            >
                                <img
                                    v-if="artwork(card)"
                                    :key="artwork(card)"
                                    class="home-art"
                                    :src="artwork(card)"
                                    alt=""
                                    draggable="false"
                                    @error="failed.add($event.target.src)"
                                />
                                <svg
                                    v-else
                                    class="home-art home-hello"
                                    viewBox="0 0 360 240"
                                    fill="none"
                                    aria-hidden="true"
                                >
                                    <g
                                        stroke="currentColor"
                                        stroke-width="4"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    >
                                        <path
                                            d="M37 69l17 4m-5-32 14 15m10-30 4 17m223 130 14 7m-32 8 7 15"
                                        />
                                        <g transform="rotate(12 240 120)">
                                            <path
                                                d="M202 58H269Q309 58 309 98V124Q309 159 274 164L278 185 247 164H202Q162 164 162 124V98Q162 58 202 58Z"
                                                fill="var(--app-secondary)"
                                            />
                                            <path
                                                d="M245 110c-25-20-35 9 0 27 35-18 25-47 0-27Z"
                                                fill="currentColor"
                                            />
                                        </g>
                                        <g transform="rotate(-12 152 114)" fill="currentColor">
                                            <path
                                                d="M105 54H185Q230 54 230 99V126Q230 169 184 169H136L94 196 98 168Q62 164 62 126V98Q62 54 105 54Z"
                                            />
                                            <path
                                                d="M120 94v10m52-10v10m-48 21q22 24 44 0"
                                                stroke="var(--app-card-background)"
                                                stroke-width="8"
                                            />
                                        </g>
                                        <path
                                            d="M251 12q0 20 18 20-18 0-18 18 0-18-18-18 18 0 18-20Z"
                                            fill="currentColor"
                                        />
                                    </g>
                                </svg>
                                <div class="home-copy">
                                    <h2 class="app-heading-hero">{{ card.title }}</h2>
                                    <p class="app-description">{{ card.description }}</p>
                                    <a
                                        :href="getPageHash(card.page)"
                                        class="ui-button ui-button--primary"
                                        @focus="setReading(true)"
                                        @blur="setReading(false)"
                                        >{{ card.action }}</a
                                    >
                                </div>
                            </article>
                        </Transition>
                    </div>
                    <div class="home-controls">
                        <button
                            v-for="(card, i) in slides"
                            :key="card.page"
                            type="button"
                            class="home-dot"
                            :aria-label="card.title"
                            :aria-current="active === card.page ? 'true' : undefined"
                            @click="move(i - index)"
                        ></button>
                        <button
                            type="button"
                            class="home-play"
                            :aria-label="
                                paused ? 'Включить автопрокрутку' : 'Остановить автопрокрутку'
                            "
                            @click="toggle"
                        >
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 16 16"
                                fill="currentColor"
                                aria-hidden="true"
                            >
                                <path v-if="paused" d="M4 2L14 8 4 14Z" />
                                <path v-else d="M3 2h3v12H3zm7 0h3v12h-3z" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </section>
</template>
