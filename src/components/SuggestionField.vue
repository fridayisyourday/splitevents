<script setup>
    import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
    import { getTelegramInitData } from "../../js/telegram.js";
    import { fetchSuggestions } from "../../js/api.js";

    const props = defineProps({ nominationId: { type: String, required: true } });
    const draft = defineModel({ type: String, required: true });
    const emit = defineEmits(["confirm"]);
    const input = ref(null);
    const opened = ref(false);
    const status = ref("");
    const suggestions = ref([]);
    const active = ref(-1);
    const matches = computed(() =>
        suggestions.value.filter((value) =>
            value.toLocaleLowerCase("ru").includes(draft.value.trim().toLocaleLowerCase("ru")),
        ),
    );
    let pending;
    function close() {
        opened.value = false;
        active.value = -1;
        pending?.abort();
    }
    async function open() {
        if (opened.value) return;
        opened.value = true;
        const initData = getTelegramInitData();
        if (!initData) {
            status.value = "telegram";
            return;
        }
        status.value = "loading";
        suggestions.value = [];
        const controller = new AbortController();
        pending = controller;
        const timeout = setTimeout(() => controller.abort(), 10000);
        try {
            const values = await fetchSuggestions(initData, props.nominationId, controller.signal);
            if (pending === controller && opened.value) {
                suggestions.value = values;
                status.value = "ready";
            }
        } catch {
            if (pending === controller && opened.value) status.value = "error";
        } finally {
            clearTimeout(timeout);
        }
    }
    function pick(value) {
        draft.value = value;
        close();
    }
    function move(step) {
        if (!opened.value) {
            void open();
            return;
        }
        if (matches.value.length)
            active.value =
                active.value < 0
                    ? step > 0
                        ? 0
                        : matches.value.length - 1
                    : (active.value + step + matches.value.length) % matches.value.length;
        nextTick(() =>
            document
                .getElementById("suggestion-option-" + active.value)
                ?.scrollIntoView({ block: "nearest" }),
        );
    }
    function confirm() {
        if (opened.value && matches.value[active.value]) pick(matches.value[active.value]);
        else emit("confirm");
    }
    function escape(event) {
        if (opened.value) {
            event.stopPropagation();
            close();
        }
    }
    onMounted(() => input.value?.focus({ preventScroll: true }));
    onBeforeUnmount(close);
</script>
<template>
    <input
        ref="input"
        v-model="draft"
        class="vote-suggest-input"
        type="text"
        maxlength="80"
        autocomplete="off"
        placeholder="твой вариант"
        aria-label="свой вариант номинанта"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="opened"
        :aria-controls="opened ? 'vote-suggestion-options' : undefined"
        :aria-activedescendant="opened && active >= 0 ? 'suggestion-option-' + active : undefined"
        @focus="open"
        @click="open"
        @input="
            active = -1;
            open();
        "
        @blur="close"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="confirm"
        @keydown.esc="escape"
    />
    <Transition name="vote-suggestions">
        <div v-if="opened" class="vote-suggestions-panel">
            <div id="vote-suggestion-options" role="listbox" aria-label="Предложенные варианты">
                <div
                    v-for="(value, index) in matches"
                    :id="'suggestion-option-' + index"
                    :key="value"
                    role="option"
                    :aria-selected="active === index"
                    @mousedown.prevent
                    @click="pick(value)"
                >
                    {{ value }}
                </div>
            </div>
            <span v-if="!matches.length" role="status">{{
                status === "loading"
                    ? "Загружаем варианты…"
                    : status === "error"
                      ? "Не удалось загрузить варианты"
                      : status === "telegram"
                        ? "Варианты доступны в Telegram"
                        : suggestions.length
                          ? "Совпадений нет"
                          : "Пока нет предложений"
            }}</span>
        </div>
    </Transition>
</template>
