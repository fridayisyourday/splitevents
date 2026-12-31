<script setup>
    import PostFeed from "./PostFeed.vue";
    import AutoCarousel from "./AutoCarousel.vue";
    import { computed, ref, onMounted, onBeforeUnmount } from "vue";
    import { getCurrentPage, getPageHash } from "../../js/navigation.js";
    import { APP_EVENTS } from "../../js/app-events.js";
    import { PUBLISHED_EVENTS as EVENTS } from "../../js/events/data.js";
    import { getActiveEventsCount } from "../../js/events/active-state.js";
    import { getHiddenEventIds } from "../../js/events/hidden-state.js";
    import { getTelegramUserId } from "../../js/telegram.js";
    import { getEventMobileCoverUrl, getEventCoverUrl } from "../../js/media.js";
    import { SERVERS } from "../../js/servers/data.js";

    const squash = EVENTS.find((event) => event.id === "squash-award-2026");
    const server = SERVERS.find((item) => item.id === "technocracy");
    const cards = [
        {
            id: "events",
            title: "SQUASH!",
            description: "главная премия ρumρkin ρie",
            action: "к событиям",
            image: getEventMobileCoverUrl(squash?.id),
            fallback: getEventCoverUrl(squash?.id),
        },
        {
            id: "servers",
            title: "TECHNOCRACY",
            description: "сервер Minecraft от Burgomister",
            action: "к серверам",
            image: server?.gallery?.[1],
            fallback: server?.banner,
        },
        {
            id: "profile",
            title: "ВСЕМ ПРИВЕТ!",
            description: "теперь у нас есть собственное приложение. начни со своего профиля!",
            action: "настроить профиль",
        },
    ];
    const failed = ref(new Set());
    function artwork(card) {
        return [card.image, card.fallback].find((url) => url && !failed.value.has(url));
    }
    const showAward = ref(Boolean(squash));
    const slides = computed(() => (showAward.value ? cards : cards.slice(1)));
    let expiry;
    function sync() {
        window.clearTimeout(expiry);
        if (getCurrentPage() === "home" && !document.hidden) {
            const now = Date.now();
            showAward.value = Boolean(
                squash &&
                getActiveEventsCount([squash], getHiddenEventIds(getTelegramUserId()), now),
            );
            if (showAward.value && squash.endsAt)
                expiry = window.setTimeout(
                    sync,
                    Math.min(Date.parse(squash.endsAt) - now, 2147483647),
                );
        }
    }
    onMounted(() => {
        sync();
        window.addEventListener(APP_EVENTS.menuPage, sync);
        document.addEventListener("visibilitychange", sync);
    });
    onBeforeUnmount(() => {
        window.clearTimeout(expiry);
        window.removeEventListener(APP_EVENTS.menuPage, sync);
        document.removeEventListener("visibilitychange", sync);
    });
</script>

<template>
    <section id="home-page" class="page-view" aria-label="Главная страница">
        <div class="section-page home-page">
            <div class="section-page-content home-page-content page-container">
                <AutoCarousel
                    v-slot="{ slide: card }"
                    class="section-page-body home-page-body"
                    page="home"
                    :slides="slides"
                    label="Главное"
                >
                    <article class="home-card" :class="'home-card--' + card.id">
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
                                <g transform="rotate(12 240 120)">
                                    <path
                                        d="M202 58H269Q309 58 309 98V124Q309 159 274 164L278 185 247 164H202Q162 164 162 124V98Q162 58 202 58Z"
                                        fill="var(--app-secondary)"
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
                            </g>
                        </svg>
                        <div class="home-copy">
                            <h2 class="app-heading-hero">{{ card.title }}</h2>
                            <p class="app-description">{{ card.description }}</p>
                            <a :href="getPageHash(card.id)" class="ui-button ui-button--primary">{{
                                card.action
                            }}</a>
                        </div>
                    </article>
                </AutoCarousel>
                <PostFeed page="home" />
            </div>
        </div>
    </section>
</template>
