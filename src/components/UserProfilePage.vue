<script setup>
    import PostFeed from "./PostFeed.vue";
    import { computed, ref } from "vue";
    import { fetchPublicProfile } from "../../js/api.js";
    import { getTelegramInitData } from "../../js/telegram.js";
    import { copyTextToClipboard } from "../../js/clipboard.js";
    import { notifyError, notifySuccess } from "../../js/notifications.js";
    import {
        getProfileDisplayName,
        getProfileUsername,
        getSafeProfileImageUrl,
        isAdministratorUsername,
    } from "../../js/pages/profile-presentation.js";
    import { useRouteRequest } from "../useRouteRequest.js";
    import { getPublicUserId } from "../../js/navigation.js";

    const initData = getTelegramInitData();
    const status = ref("idle");
    const profile = ref(null);
    const avatarLoaded = ref(false);
    const bannerLoaded = ref(false);
    const avatarFailed = ref(false);
    const bannerFailed = ref(false);

    const avatarUrl = computed(() => getSafeProfileImageUrl(profile.value?.avatar_url, "avatar"));
    const bannerUrl = computed(() => getSafeProfileImageUrl(profile.value?.banner_url, "banner"));
    const displayName = computed(() => getProfileDisplayName(profile.value));
    const username = computed(() => getProfileUsername(profile.value));
    const canCopyUsername = computed(() => Boolean(profile.value?.username?.trim()));
    const isAdministrator = computed(() => isAdministratorUsername(profile.value?.username));

    async function copyTelegramTag() {
        if (!canCopyUsername.value) return;

        try {
            await copyTextToClipboard(username.value);
            notifySuccess("скопировано");
        } catch {
            notifyError("не удалось скопировать тег", "попробуйте выделить тег вручную.");
        }
    }

    async function loadProfile(signal) {
        const publicId = getPublicUserId();
        profile.value = null;
        avatarLoaded.value = false;
        bannerLoaded.value = false;
        avatarFailed.value = false;
        bannerFailed.value = false;

        if (!initData || !publicId) {
            status.value = "error";
            return;
        }

        status.value = "loading";

        try {
            const user = await fetchPublicProfile(initData, publicId, signal);
            if (signal.aborted) return;
            profile.value = user;
            status.value = "ready";
        } catch (error) {
            if (signal.aborted) return;
            console.error("SplitEvents: public profile failed", error);
            status.value = "error";
        }
    }

    function handleAvatarLoad() {
        avatarLoaded.value = true;
    }

    function handleBannerLoad() {
        bannerLoaded.value = true;
    }

    function handleAvatarError() {
        avatarFailed.value = true;
        avatarLoaded.value = false;
    }

    function handleBannerError() {
        bannerFailed.value = true;
        bannerLoaded.value = false;
    }

    useRouteRequest("users", loadProfile);
</script>

<template>
    <section id="user-profile-page" class="page-view" aria-label="Профиль пользователя">
        <div class="section-page public-profile-page">
            <div class="section-page-content public-profile-page-content page-container">
                <div class="section-page-body public-profile-page-body">
                    <div
                        v-if="status === 'loading' || status === 'idle'"
                        class="public-profile-loading"
                        role="status"
                        aria-live="polite"
                        aria-label="загрузка профиля"
                    >
                        <svg
                            class="lucide-icon friends-loading-spinner"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                            focusable="false"
                        >
                            <use href="#icon-loader-circle"></use>
                        </svg>
                    </div>

                    <div v-else-if="status === 'error'" class="public-profile-status">
                        <div class="empty-state" role="status" aria-live="polite">
                            <p class="empty-state-message">не удалось открыть профиль</p>
                            <p class="empty-state-note">
                                возможно, пользователь больше не зарегистрирован
                            </p>
                        </div>
                    </div>

                    <article v-else-if="profile" class="profile-card profile-card--readonly">
                        <div class="profile-cover">
                            <div
                                class="profile-banner-placeholder"
                                :hidden="Boolean(bannerUrl) && bannerLoaded && !bannerFailed"
                                aria-hidden="true"
                            ></div>
                            <img
                                v-if="bannerUrl && !bannerFailed"
                                :key="bannerUrl"
                                class="profile-banner-image"
                                fetchpriority="high"
                                :src="bannerUrl"
                                alt=""
                                loading="eager"
                                decoding="async"
                                :hidden="!bannerLoaded"
                                @load="handleBannerLoad"
                                @error="handleBannerError"
                            />

                            <div class="profile-avatar">
                                <img
                                    v-if="avatarUrl && !avatarFailed"
                                    :key="avatarUrl"
                                    class="profile-avatar-image"
                                    :src="avatarUrl"
                                    alt="фотография профиля"
                                    loading="eager"
                                    decoding="async"
                                    referrerpolicy="no-referrer"
                                    :hidden="!avatarLoaded"
                                    @load="handleAvatarLoad"
                                    @error="handleAvatarError"
                                />
                                <div
                                    class="profile-avatar-placeholder"
                                    :hidden="Boolean(avatarUrl) && avatarLoaded && !avatarFailed"
                                    aria-hidden="true"
                                >
                                    <svg
                                        class="lucide-icon"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                        focusable="false"
                                    >
                                        <use href="#icon-user-round"></use>
                                    </svg>
                                </div>
                            </div>
                        </div>

                        <div class="profile-details">
                            <div class="profile-name-row">
                                <span class="profile-nickname">{{ displayName }}</span>
                                <button
                                    v-if="isAdministrator"
                                    class="account-status-badge"
                                    type="button"
                                    aria-label="администратор"
                                    @click="notifySuccess('администратор')"
                                >
                                    <svg
                                        class="lucide-icon"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="3"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                        focusable="false"
                                    >
                                        <use href="#icon-check"></use>
                                    </svg>
                                </button>
                            </div>
                            <button
                                class="profile-telegram-tag"
                                type="button"
                                :disabled="!canCopyUsername"
                                aria-label="скопировать Telegram-тег"
                                title="скопировать Telegram-тег"
                                @click="copyTelegramTag"
                            >
                                {{ username }}
                            </button>
                        </div>
                    </article>
                    <PostFeed v-if="profile" :key="profile.public_id" page="users" />
                </div>
            </div>
        </div>
    </section>
</template>
