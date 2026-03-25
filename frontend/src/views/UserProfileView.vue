<template>
  <div class="page ams-fade-in">
    <p class="back">
      <router-link class="back-link" to="/">{{ t("userProfile.backHome") }}</router-link>
    </p>

    <section v-if="loadErr" class="banner error">{{ loadErr }}</section>
    <section v-else-if="pending" class="muted">{{ t("common.loading") }}</section>

    <template v-else-if="p">
      <header class="head">
        <div class="avatar-wrap">
          <img v-if="p.avatarUrl" :src="p.avatarUrl" alt="" class="avatar-img" />
          <div v-else class="avatar-ph">{{ initials }}</div>
        </div>
        <div class="head-text">
          <h2 class="title">{{ displayName }}</h2>
          <p class="meta">
            <span class="pill" :class="p.role">{{ roleLabel(p.role) }}</span>
            <span v-if="p.telegramUsername" class="tg">@{{ p.telegramUsername }}</span>
          </p>
          <p v-if="lastSeenLabel" class="seen">{{ t("userProfile.lastSeen") }}: {{ lastSeenLabel }}</p>
        </div>
      </header>

      <section class="panel">
        <h3 class="sub">{{ t("userProfile.about") }}</h3>
        <dl class="dl">
          <template v-if="p.profileFirstName || p.profileLastName">
            <dt>{{ t("userProfile.fullName") }}</dt>
            <dd>{{ [p.profileFirstName, p.profileLastName].filter(Boolean).join(" ") || "—" }}</dd>
          </template>
          <template v-if="p.contactPhone">
            <dt>{{ t("userProfile.phone") }}</dt>
            <dd>{{ p.contactPhone }}</dd>
          </template>
          <template v-if="p.trafficSources">
            <dt>{{ t("userProfile.trafficSources") }}</dt>
            <dd class="pre">{{ p.trafficSources }}</dd>
          </template>
        </dl>
        <p v-if="p.bio" class="bio">{{ p.bio }}</p>
        <p v-if="emptyPublic" class="muted empty-hint">{{ t("userProfile.emptyPublic") }}</p>
      </section>

      <section class="panel">
        <h3 class="sub">{{ t("userProfile.chatHistory") }}</h3>
        <p v-if="!chatList.length" class="muted">{{ t("userProfile.noChat") }}</p>
        <ul v-else class="chat-list">
          <li v-for="m in chatList" :key="m.id" class="chat-item" :class="{ deleted: m.deleted }">
            <time class="t">{{ formatTime(m.createdAt) }}</time>
            <span class="txt">{{ m.deleted ? t("chat.deleted") : m.body }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { useRoute } from "vue-router"
import { useQuery } from "@tanstack/vue-query"
import api from "../api/http"

const { t, locale } = useI18n()
const route = useRoute()

const userId = computed(() => Number(route.params.id))

const profileQ = useQuery({
  queryKey: computed(() => ["public-profile", userId.value]),
  queryFn: async () => {
    const { data } = await api.get(`/profiles/${userId.value}`)
    return data
  },
  enabled: computed(() => Number.isFinite(userId.value) && userId.value > 0),
})

const p = computed(() => profileQ.data.value ?? null)
const pending = computed(() => profileQ.isPending.value)
const loadErr = computed(() => {
  const e = profileQ.error.value
  return e ? e.response?.data?.message || e.message || String(e) : ""
})

const chatList = computed(() => {
  const raw = p.value?.recentChatMessages
  return Array.isArray(raw) ? [...raw].reverse() : []
})

const displayName = computed(() => {
  if (!p.value) return ""
  const a = [p.value.profileFirstName, p.value.profileLastName].filter(Boolean).join(" ").trim()
  if (a) return a
  return p.value.name || `#${p.value.id}`
})

const initials = computed(() => {
  const n = displayName.value || "?"
  return n.slice(0, 2).toUpperCase()
})

const emptyPublic = computed(() => {
  if (!p.value) return false
  return (
    !p.value.bio &&
    !p.value.trafficSources &&
    !p.value.contactPhone &&
    !p.value.profileFirstName &&
    !p.value.profileLastName
  )
})

const lastSeenLabel = computed(() => {
  const iso = p.value?.lastSeenAt
  if (!iso) return ""
  const map = { uk: "uk-UA", en: "en-US", de: "de-DE", ru: "ru-RU", ka: "ka-GE" }
  const tag = map[locale.value] || "en-US"
  try {
    return new Date(iso).toLocaleString(tag, { dateStyle: "short", timeStyle: "short" })
  } catch {
    return iso
  }
})

function roleLabel(role) {
  if (role === "admin") return t("chat.roleAdmin")
  if (role === "buyer") return t("chat.roleBuyer")
  return role || ""
}

function formatTime(iso) {
  const map = { uk: "uk-UA", en: "en-US", de: "de-DE", ru: "ru-RU", ka: "ka-GE" }
  const tag = map[locale.value] || "en-US"
  try {
    return new Date(iso).toLocaleString(tag, { dateStyle: "short", timeStyle: "short" })
  } catch {
    return ""
  }
}

</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  max-width: 640px;
}
.back {
  margin: 0;
}
.back-link {
  color: var(--ams-accent);
  text-decoration: none;
  font-size: 0.9rem;
}
.back-link:hover {
  text-decoration: underline;
}
.head {
  display: flex;
  gap: 1.1rem;
  align-items: flex-start;
}
.avatar-wrap {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid var(--ams-border);
  flex-shrink: 0;
}
.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.avatar-ph {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--ams-accent) 22%, var(--ams-panel));
  font-weight: 700;
  font-size: 1.35rem;
  color: var(--ams-text);
}
.title {
  margin: 0 0 0.35rem;
  font-size: 1.45rem;
  font-weight: 600;
  color: var(--ams-text);
}
.meta {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  font-size: 0.9rem;
}
.seen {
  margin: 0.35rem 0 0;
  font-size: 0.82rem;
  color: var(--ams-muted);
}
.pill {
  font-size: 0.75rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  text-transform: lowercase;
}
.pill.admin {
  background: color-mix(in srgb, #f4212e 18%, transparent);
  color: #f4212e;
}
.pill.buyer {
  background: color-mix(in srgb, var(--ams-accent) 22%, transparent);
  color: var(--ams-accent);
}
.tg {
  color: var(--ams-muted);
}
.panel {
  padding: 1.1rem 1.2rem;
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 12px;
}
.sub {
  margin: 0 0 0.75rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--ams-text);
}
.dl {
  margin: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.35rem 1rem;
  font-size: 0.9rem;
}
.dl dt {
  color: var(--ams-muted);
  font-weight: 500;
}
.dl dd {
  margin: 0;
  color: var(--ams-text);
}
.pre {
  white-space: pre-wrap;
  word-break: break-word;
}
.bio {
  margin: 0.85rem 0 0;
  white-space: pre-wrap;
  color: var(--ams-text);
  line-height: 1.45;
}
.empty-hint {
  margin: 0;
}
.chat-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.chat-item {
  display: flex;
  gap: 0.65rem;
  font-size: 0.88rem;
  align-items: baseline;
}
.chat-item.deleted .txt {
  color: var(--ams-muted);
  font-style: italic;
}
.chat-item .t {
  flex-shrink: 0;
  font-size: 0.78rem;
  color: var(--ams-muted);
}
.chat-item .txt {
  color: var(--ams-text);
  word-break: break-word;
}
.banner.error {
  padding: 0.75rem 1rem;
  border-radius: 8px;
  background: color-mix(in srgb, #f4212e 15%, transparent);
  color: var(--ams-text);
  border: 1px solid color-mix(in srgb, #f4212e 35%, transparent);
}
.muted {
  color: var(--ams-muted);
}
</style>
