<script setup>
    import { ref, onBeforeUnmount } from "vue";
    import { getTelegramInitData } from "../../js/telegram.js";
    import { requestPosts } from "../../js/api.js";
    import { getPageHash, getPublicUserId } from "../../js/navigation.js";
    import { getSafeProfileImageUrl } from "../../js/pages/profile-presentation.js";
    import { useRouteRequest } from "../useRouteRequest.js";
    import "../../css/posts.css";

    const props = defineProps({ page: { type: String, required: true } });
    const init = getTelegramInitData();
    const posts = ref([]);
    const draft = ref("");
    const dialog = ref(null);
    const removing = ref(null);
    const oldest = ref(null);
    const busy = ref(false);
    const loading = ref(false);
    const error = ref("");
    const issue = ref("");
    const expanded = ref(new Set());
    let signal;
    let version = 0;
    let midnight;
    const today = ref(new Date());
    const call = (fields) => requestPosts(init, fields);
    function dateLabel(created) {
        const d = new Date(created);
        const yesterday = new Date(today.value);
        yesterday.setDate(yesterday.getDate() - 1);
        const day =
            d.toDateString() === today.value.toDateString()
                ? "сегодня"
                : d.toDateString() === yesterday.toDateString()
                  ? "вчера"
                  : d.toLocaleDateString("ru-RU");
        return day + ", " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    }
    function updateDay() {
        today.value = new Date();
        const next = new Date();
        next.setHours(24, 0, 0, 0);
        midnight = setTimeout(updateDay, next.getTime() - Date.now() + 100);
    }
    async function refresh() {
        if (!init || signal?.aborted) return;
        const token = ++version;
        loading.value = true;
        error.value = "";
        try {
            const scope = props.page === "users" ? getPublicUserId() : props.page;
            const data = await requestPosts(init, { action: "list", scope }, signal);
            if (token === version && !signal.aborted) posts.value = data.posts;
        } catch {
            if (token === version && !signal.aborted)
                error.value = "не удалось загрузить публикации";
        } finally {
            if (token === version) loading.value = false;
        }
    }
    useRouteRequest(props.page, (s) => {
        signal = s;
        s.addEventListener("abort", () => {
            clearTimeout(midnight);
            dialog.value?.close();
            posts.value = [];
            expanded.value.clear();
        });
        updateDay();
        return refresh();
    });
    onBeforeUnmount(() => clearTimeout(midnight));
    async function like(post) {
        if (post.pending || loading.value) return;
        post.pending = true;
        error.value = "";
        try {
            const result = await call({ action: post.liked ? "unlike" : "like", id: post.id });
            Object.assign(post, result);
        } catch {
            error.value = "не удалось обновить отметку";
        } finally {
            post.pending = false;
        }
    }
    function openEditor(post = null) {
        removing.value = post;
        oldest.value = null;
        issue.value = "";
        dialog.value.showModal();
    }
    async function submit() {
        if (busy.value) return;
        busy.value = true;
        issue.value = "";
        const deleting = removing.value;
        try {
            const response = await call(
                deleting
                    ? { action: "delete", id: deleting.id }
                    : { action: "create", body: draft.value, replace: oldest.value?.id || 0 },
            );
            if (response.confirm) {
                oldest.value = response.confirm;
                return;
            }
            if (!deleting) draft.value = "";
            dialog.value.close();
            await refresh();
        } catch (e) {
            oldest.value = null;
            issue.value =
                {
                    slow_down: "между публикациями должно пройти 30 секунд",
                    missing_post: "публикация уже удалена",
                    invalid_body: "введи от 1 до 2 000 символов",
                }[e.message] || "не удалось сохранить изменения. попробуй ещё раз.";
        } finally {
            busy.value = false;
        }
    }
</script>
<template>
    <section v-if="init" class="post-feed" aria-label="Публикации">
        <div v-if="page === 'profile'" class="post-tools">
            <button
                type="button"
                class="ui-button ui-button--primary"
                :disabled="busy"
                @click="openEditor()"
            >
                создать пост
            </button>
            <span v-if="!loading && !error">{{ posts.length }} / 10</span>
        </div>
        <button
            v-if="page === 'home'"
            class="post-add ui-button ui-button--primary"
            type="button"
            aria-label="создать пост"
            :disabled="busy"
            @click="openEditor()"
        >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
        </button>
        <div v-if="error" role="alert">
            {{ error }} <button class="post-link" type="button" @click="refresh">обновить</button>
        </div>
        <p v-else-if="loading && !posts.length" role="status">загрузка публикаций…</p>
        <p v-else-if="!posts.length" class="post-empty">
            {{ page === "home" ? "пока нет публикаций" : "здесь пока нет публикаций" }}
        </p>
        <article v-for="post in posts" :key="post.id" class="post-card">
            <header class="post-tools">
                <a
                    class="post-author"
                    :href="post.mine ? getPageHash('profile') : '#/users/' + post.author.public_id"
                >
                    <span class="post-photo">
                        {{ Array.from(post.author.display_name)[0] }}
                        <img
                            v-if="getSafeProfileImageUrl(post.author.avatar_url)"
                            :src="getSafeProfileImageUrl(post.author.avatar_url)"
                            loading="lazy"
                            alt=""
                            @error="$event.target.hidden = true"
                        /> </span
                    >{{ post.author.display_name }}
                </a>
                <button
                    v-if="post.mine"
                    class="post-remove"
                    type="button"
                    aria-label="удалить пост"
                    :disabled="busy"
                    @click="openEditor(post)"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
                    </svg>
                </button>
            </header>
            <p
                class="post-body"
                :class="{
                    'post-short':
                        !expanded.has(post.id) &&
                        (post.body.length > 420 || post.body.split('\n').length > 7),
                }"
            >
                {{ post.body }}
            </p>
            <button
                v-if="
                    !expanded.has(post.id) &&
                    (post.body.length > 420 || post.body.split('\n').length > 7)
                "
                type="button"
                class="post-link"
                @click="expanded.add(post.id)"
            >
                показать полностью
            </button>
            <footer class="post-tools">
                <time :datetime="new Date(post.created).toISOString()">{{
                    dateLabel(post.created)
                }}</time>
                <button
                    class="post-like"
                    type="button"
                    :aria-pressed="post.liked"
                    :disabled="post.pending || loading"
                    :aria-label="'нравится, ' + post.likes"
                    @click="like(post)"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 21 3.8 13C-2 6.7 6.3-1 12 5.7 17.7-1 26 6.7 20.2 13Z" /></svg
                    >{{ post.likes }}
                </button>
            </footer>
        </article>
        <dialog
            v-if="page !== 'users'"
            ref="dialog"
            class="post-dialog"
            aria-label="Публикация"
            @cancel="busy && $event.preventDefault()"
        >
            <form @submit.prevent="submit">
                <h2>
                    {{
                        removing ? "Удалить пост?" : oldest ? "У тебя уже 10 постов" : "Новый пост"
                    }}
                </h2>
                <p v-if="removing" class="post-preview">{{ removing.body }}</p>
                <template v-else-if="oldest"
                    ><p>Новый пост заменит самый старый вместе со всеми отметками «нравится».</p>
                    <p class="post-preview">{{ oldest.preview }}</p></template
                >
                <template v-else>
                    <textarea
                        v-model="draft"
                        autofocus
                        rows="6"
                        aria-label="Текст поста"
                        placeholder="чем хочешь поделиться?"
                        :disabled="busy"
                        maxlength="2000"
                    ></textarea>
                    <small>{{ draft.length }} / 2000</small>
                </template>
                <p v-if="issue" role="alert">{{ issue }}</p>
                <div class="post-actions">
                    <button
                        type="button"
                        class="ui-button ui-button--secondary"
                        :disabled="busy"
                        @click="oldest ? (oldest = null) : dialog.close()"
                    >
                        {{ oldest ? "назад" : "отмена" }}
                    </button>
                    <button
                        type="submit"
                        class="ui-button ui-button--primary"
                        :disabled="busy || (!removing && !draft.trim())"
                    >
                        {{ removing ? "удалить" : "опубликовать" }}
                    </button>
                </div>
            </form>
        </dialog>
    </section>
</template>
