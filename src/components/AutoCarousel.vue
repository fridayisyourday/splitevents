<script setup>
    import { computed, ref, onMounted, onBeforeUnmount, watch } from "vue";
    import { APP_EVENTS } from "../../js/app-events.js";
    import { getCurrentPage } from "../../js/navigation.js";
    const props = defineProps({
        page: { type: String, required: true },
        slides: { type: Array, required: true },
        label: { type: String, required: true },
    });
    const current = ref(props.slides[0]?.id);
    const previous = ref(null);
    const reverse = ref(false);
    const index = computed(() => props.slides.findIndex((item) => item.id === current.value));
    let timer;
    let start;
    function touchCancel() {
        start = null;
    }
    function schedule() {
        window.clearTimeout(timer);
        if (!document.hidden && getCurrentPage() === props.page && props.slides.length > 1) {
            timer = window.setTimeout(() => move(1), 7000);
        }
    }
    function move(step) {
        if (!step) return;
        reverse.value = step < 0;
        previous.value = current.value;
        const count = props.slides.length;
        current.value = props.slides[(index.value + step + count) % count].id;
        schedule();
    }
    watch(
        () => props.slides,
        () => {
            if (index.value < 0) {
                previous.value = null;
                current.value = props.slides[0]?.id;
            }
            schedule();
        },
    );
    function touchStart(event) {
        start = event.touches.length === 1 ? event.touches[0] : null;
    }
    function touchEnd(event) {
        const origin = start;
        start = null;
        if (!origin) return;
        const end = event.changedTouches[0];
        const dx = end.clientX - origin.clientX;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(end.clientY - origin.clientY)) {
            if (event.cancelable) event.preventDefault();
            move(dx < 0 ? 1 : -1);
        }
    }
    onMounted(() => {
        schedule();
        window.addEventListener(APP_EVENTS.menuPage, schedule);
        document.addEventListener("visibilitychange", schedule);
    });
    onBeforeUnmount(() => {
        window.clearTimeout(timer);
        window.removeEventListener(APP_EVENTS.menuPage, schedule);
        document.removeEventListener("visibilitychange", schedule);
    });
</script>
<template>
    <div
        role="region"
        aria-roledescription="карусель"
        :aria-label="label"
        @keydown.left.prevent="move(-1)"
        @keydown.right.prevent="move(1)"
    >
        <div
            class="auto-stage"
            :class="{ 'auto-stage--reverse': reverse }"
            @touchstart.passive="touchStart"
            @touchend="touchEnd"
            @touchcancel="touchCancel"
        >
            <div
                v-for="slide in slides"
                :key="slide.id"
                class="auto-slide"
                :class="{
                    'is-current': current === slide.id,
                    'is-entering': previous !== null && current === slide.id,
                    'is-leaving': previous === slide.id,
                }"
                :inert="current !== slide.id"
                :aria-hidden="current !== slide.id"
                @animationend.self="previous === slide.id && (previous = null)"
            >
                <slot :slide="slide"></slot>
            </div>
        </div>
        <div class="auto-controls">
            <button
                v-for="(slide, i) in slides"
                :key="slide.id"
                type="button"
                class="auto-dot"
                :aria-label="slide.title"
                :aria-current="current === slide.id ? 'true' : undefined"
                @click="move(i - index)"
            ></button>
        </div>
    </div>
</template>
