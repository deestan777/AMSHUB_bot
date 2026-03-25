<template>
  <section class="chat ams-card-hover ams-fade-in">
    <header class="chat-head">
      <h3 class="chat-title">{{ t("chat.title") }}</h3>
      <span v-if="status === 'connecting'" class="status muted">{{ t("chat.connecting") }}</span>
      <span v-else-if="status === 'disconnected'" class="status err">{{ t("chat.disconnected") }}</span>
      <span v-else class="status ok">●</span>
    </header>

    <p v-if="readOnlyActive && !auth.isAdmin" class="readonly-note">
      {{ t("chat.readOnly") }}
      <template v-if="readOnlyUntilLabel">
        {{ t("chat.readOnlyUntil") }}: {{ readOnlyUntilLabel }}
      </template>
    </p>

    <div ref="scrollRef" class="messages">
      <div
        v-for="m in messages"
        :key="`${m.id}-${locale}`"
        class="msg"
        :class="{ system: m.kind === 'system', deleted: m.deleted }"
      >
        <template v-if="m.kind === 'system'">
          <div class="system-line">{{ formatSystemBody(m.body) }}</div>
        </template>
        <template v-else>
          <img
            v-if="m.senderAvatar"
            :src="m.senderAvatar"
            alt=""
            class="msg-avatar"
            @error="onImgErr"
          />
          <div v-else class="msg-avatar ph">{{ shortName(m.senderName) }}</div>
          <div class="msg-body">
            <div class="msg-meta">
              <router-link
                v-if="m.senderId"
                class="msg-name msg-name--link"
                :to="{ name: 'user-profile', params: { id: String(m.senderId) } }"
              >
                {{ m.senderName || t("chat.emptyName") }}
              </router-link>
              <span v-else class="msg-name">{{ m.senderName || t("chat.emptyName") }}</span>
              <span class="msg-role">{{ roleLabel(m.senderRole) }}</span>
              <time class="msg-time">{{ formatTime(m.createdAt) }}</time>
            </div>
            <div class="msg-text">
              {{ m.deleted ? t("chat.deleted") : m.body }}
            </div>
            <button
              v-if="auth.isAdmin && !m.deleted"
              type="button"
              class="btn-del"
              @click="removeMessage(m.id)"
            >
              {{ t("chat.delete") }}
            </button>
          </div>
        </template>
      </div>
    </div>

    <div v-if="auth.isAdmin" class="admin-bar">
      <span class="admin-label">{{ t("chat.adminReadonly") }}:</span>
      <button
        v-for="min in [5, 10, 15, 30, 60]"
        :key="min"
        type="button"
        class="btn tiny"
        @click="setReadonly(min)"
      >
        {{ min }} {{ t("chat.minutes") }}
      </button>
      <button type="button" class="btn tiny ghost" @click="clearReadonly">
        {{ t("chat.clearReadonly") }}
      </button>
    </div>

    <p v-if="sendError" class="send-err">{{ sendError }}</p>

    <form class="composer" @submit.prevent="send">
      <input
        v-model="draft"
        type="text"
        class="composer-input"
        :placeholder="t('chat.placeholder')"
        :disabled="!canType"
        maxlength="2000"
        autocomplete="off"
      />
      <button type="submit" class="btn-send" :disabled="!canType || !draft.trim()">
        {{ t("chat.send") }}
      </button>
    </form>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick, unref } from "vue"
import { io } from "socket.io-client"
import { useI18n } from "vue-i18n"
import { useAuthStore } from "../stores/auth"

const { t, locale } = useI18n()
const auth = useAuthStore()

const messages = ref([])
const readOnlyUntil = ref(null)
const status = ref("connecting")
const draft = ref("")
const sendError = ref("")
const scrollRef = ref(null)

let socket = null

const readOnlyActive = computed(() => {
  if (!readOnlyUntil.value) return false
  return new Date(readOnlyUntil.value).getTime() > Date.now()
})

const readOnlyUntilLabel = computed(() => {
  if (!readOnlyUntil.value) return ""
  const map = { uk: "uk-UA", en: "en-US", de: "de-DE", ru: "ru-RU", ka: "ka-GE" }
  const tag = map[locale.value] || "en-US"
  try {
    return new Date(readOnlyUntil.value).toLocaleString(tag)
  } catch {
    return readOnlyUntil.value
  }
})

const canType = computed(() => {
  if (status.value !== "connected") return false
  if (readOnlyActive.value && !auth.isAdmin) return false
  return true
})

function roleLabel(role) {
  if (role === "admin") return t("chat.roleAdmin")
  if (role === "buyer") return t("chat.roleBuyer")
  return role || ""
}

function shortName(name) {
  const s = (name || "?").trim()
  return s.slice(0, 2).toUpperCase()
}

function formatTime(iso) {
  const map = { uk: "uk-UA", en: "en-US", de: "de-DE", ru: "ru-RU", ka: "ka-GE" }
  const tag = map[locale.value] || "en-US"
  try {
    return new Date(iso).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit" })
  } catch {
    return ""
  }
}

/** Системні рядки з бекенду: JSON `{ _i18n, p }`; старі — звичайний текст. */
function formatSystemBody(body) {
  if (body == null || typeof body !== "string") return ""
  const s = body.trim()
  if (!s.startsWith("{")) return body
  try {
    const o = JSON.parse(s)
    if (o && typeof o._i18n === "string" && o.p != null && typeof o.p === "object") {
      return t(o._i18n, o.p)
    }
  } catch {
    /* ignore */
  }
  return body
}

function onImgErr(e) {
  e.target.style.display = "none"
}

function scrollBottom() {
  nextTick(() => {
    const el = scrollRef.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

function connect() {
  disconnect()
  const token = unref(auth.accessToken)
  if (!token) {
    status.value = "disconnected"
    return
  }
  status.value = "connecting"
  const url =
    typeof window !== "undefined" ? `${window.location.protocol}//${window.location.host}` : ""
  socket = io(url, {
    path: "/socket.io",
    auth: { token },
    transports: ["websocket", "polling"],
    reconnectionAttempts: 8,
    reconnectionDelay: 1200,
  })

  socket.on("connect", () => {
    status.value = "connected"
  })

  socket.on("disconnect", () => {
    status.value = "disconnected"
  })

  socket.on("connect_error", () => {
    status.value = "disconnected"
  })

  socket.on("chat:init", (payload) => {
    messages.value = Array.isArray(payload?.messages) ? [...payload.messages] : []
    readOnlyUntil.value = payload?.readOnlyUntil ?? null
    scrollBottom()
  })

  socket.on("chat:message", (msg) => {
    messages.value = [...messages.value, msg]
    scrollBottom()
  })

  socket.on("chat:messageDeleted", ({ id }) => {
    messages.value = messages.value.map((m) =>
      m.id === id ? { ...m, deleted: true, body: "" } : m,
    )
  })

  socket.on("chat:state", (payload) => {
    readOnlyUntil.value = payload?.readOnlyUntil ?? null
  })
}

function disconnect() {
  if (socket) {
    socket.removeAllListeners()
    socket.disconnect()
    socket = null
  }
}

function send() {
  sendError.value = ""
  const text = draft.value.trim()
  if (!text || !socket) return
  socket.emit("chat:send", { text }, (resp) => {
    if (resp?.error) {
      const key = `chat.errors.${resp.error}`
      const translated = t(key)
      sendError.value = translated !== key ? translated : resp.error
      return
    }
    draft.value = ""
  })
}

function removeMessage(id) {
  if (!socket) return
  socket.emit("chat:admin:delete", { messageId: id }, (resp) => {
    if (resp?.error) {
      sendError.value = resp.error
    }
  })
}

function setReadonly(minutes) {
  if (!socket) return
  socket.emit("chat:admin:readonly", { minutes }, (resp) => {
    if (resp?.readOnlyUntil) {
      readOnlyUntil.value = resp.readOnlyUntil
    }
    if (resp?.error) {
      sendError.value = resp.error
    }
  })
}

function clearReadonly() {
  if (!socket) return
  socket.emit("chat:admin:readonly:clear", {}, (resp) => {
    if (resp?.error) {
      sendError.value = resp.error
    }
  })
}

watch(
  () => unref(auth.accessToken),
  () => {
    connect()
  },
)

onMounted(() => {
  connect()
})

onUnmounted(() => {
  disconnect()
})
</script>

<style scoped>
.chat {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem 1.15rem;
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 12px;
  min-height: 280px;
  max-height: min(520px, 70vh);
}
.chat-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
}
.chat-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--ams-text);
}
.status {
  font-size: 0.8rem;
}
.status.ok {
  color: #00ba7c;
}
.status.err {
  color: #f4212e;
}
.readonly-note {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ams-accent);
  padding: 0.4rem 0.6rem;
  background: color-mix(in srgb, var(--ams-accent) 12%, transparent);
  border-radius: 8px;
}
.messages {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.35rem 0;
  min-height: 140px;
}
.msg {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  font-size: 0.88rem;
}
.msg.system {
  display: block;
}
.system-line {
  font-size: 0.82rem;
  color: var(--ams-muted);
  font-family: ui-monospace, monospace;
  padding: 0.25rem 0.5rem;
  background: color-mix(in srgb, var(--ams-muted) 10%, transparent);
  border-radius: 6px;
}
.msg-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid var(--ams-border);
}
.msg-avatar.ph {
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--ams-accent) 20%, var(--ams-panel));
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--ams-text);
}
.msg-body {
  flex: 1;
  min-width: 0;
}
.msg-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.6rem;
  align-items: baseline;
  margin-bottom: 0.15rem;
}
.msg-name {
  font-weight: 600;
  color: var(--ams-text);
}
.msg-name--link {
  text-decoration: none;
  color: var(--ams-accent);
}
.msg-name--link:hover {
  text-decoration: underline;
}
.msg-role {
  font-size: 0.72rem;
  text-transform: lowercase;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  background: color-mix(in srgb, var(--ams-text) 10%, transparent);
  color: var(--ams-muted);
}
.msg-time {
  font-size: 0.72rem;
  color: var(--ams-muted);
  margin-left: auto;
}
.msg-text {
  color: var(--ams-text);
  word-break: break-word;
  white-space: pre-wrap;
}
.msg.deleted .msg-text {
  color: var(--ams-muted);
  font-style: italic;
}
.btn-del {
  margin-top: 0.35rem;
  font-size: 0.72rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  border: 1px solid var(--ams-border);
  background: transparent;
  color: #f4212e;
  cursor: pointer;
}
.admin-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
  padding-top: 0.25rem;
  border-top: 1px solid var(--ams-border);
}
.admin-label {
  font-size: 0.78rem;
  color: var(--ams-muted);
  width: 100%;
}
.btn.tiny {
  font-size: 0.75rem;
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
  cursor: pointer;
}
.btn.tiny.ghost {
  border-style: dashed;
}
.composer {
  display: flex;
  gap: 0.5rem;
  padding-top: 0.35rem;
  border-top: 1px solid var(--ams-border);
}
.composer-input {
  flex: 1;
  min-width: 0;
  padding: 0.55rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
  font-size: 0.9rem;
}
.btn-send {
  padding: 0.55rem 1rem;
  border-radius: 8px;
  border: none;
  background: var(--ams-accent);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}
.btn-send:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.send-err {
  margin: 0;
  font-size: 0.8rem;
  color: #f4212e;
}
@media (max-width: 540px) {
  .chat {
    max-height: min(480px, 65vh);
  }
}
</style>
