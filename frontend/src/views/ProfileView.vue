<template>
  <div class="page ams-fade-in">
    <h2 class="title">{{ t("profile.title") }}</h2>
    <p class="lead">{{ t("profile.leadExtended") }}</p>

    <section v-if="banner" class="banner" :class="bannerType">{{ banner }}</section>

    <section v-if="loading" class="muted">{{ t("common.loading") }}</section>

    <form v-else class="panel" @submit.prevent="saveProfile">
      <div class="avatar-block">
        <div class="avatar-wrap">
          <img
            v-if="previewUrl || form.avatarUrl"
            :src="previewUrl || form.avatarUrl"
            alt=""
            class="avatar-img"
          />
          <div v-else class="avatar-placeholder">{{ initials }}</div>
        </div>
        <div class="avatar-actions">
          <label class="btn ghost file-label">
            {{ t("profile.chooseFile") }}
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" @change="onFile" />
          </label>
          <button
            type="button"
            class="btn primary"
            :disabled="!pendingFile || uploading"
            @click="uploadAvatar"
          >
            {{ uploading ? "…" : t("profile.uploadAvatar") }}
          </button>
        </div>
      </div>

      <h3 class="sec-title">{{ t("profile.sectionAccount") }}</h3>
      <label>
        <span>{{ t("profile.email") }}</span>
        <input v-model="form.email" type="email" required autocomplete="email" />
      </label>
      <label>
        <span>{{ t("profile.name") }}</span>
        <input v-model="form.name" type="text" autocomplete="name" />
      </label>
      <label>
        <span>{{ t("profile.passwordHint") }}</span>
        <input v-model="form.password" type="password" autocomplete="new-password" />
      </label>

      <h3 class="sec-title">{{ t("profile.sectionPublic") }}</h3>
      <label>
        <span>{{ t("profile.firstName") }}</span>
        <input v-model="form.profileFirstName" type="text" autocomplete="given-name" />
      </label>
      <label>
        <span>{{ t("profile.lastName") }}</span>
        <input v-model="form.profileLastName" type="text" autocomplete="family-name" />
      </label>
      <label>
        <span>{{ t("profile.telegramUsername") }}</span>
        <input v-model="form.telegramUsername" type="text" placeholder="username" autocomplete="off" />
      </label>
      <label>
        <span>{{ t("profile.contactPhone") }}</span>
        <input v-model="form.contactPhone" type="tel" autocomplete="tel" />
      </label>
      <label>
        <span>{{ t("profile.bio") }}</span>
        <textarea v-model="form.bio" rows="3" maxlength="2000"></textarea>
      </label>
      <label>
        <span>{{ t("profile.trafficSources") }}</span>
        <textarea v-model="form.trafficSources" rows="3" maxlength="4000"></textarea>
      </label>

      <h3 class="sec-title">{{ t("profile.sectionTelegram") }}</h3>
      <p class="hint">{{ t("profile.telegramIdHint") }}</p>
      <label>
        <span>{{ t("users.telegramId") }}</span>
        <input v-model="form.telegramId" type="text" inputmode="numeric" autocomplete="off" />
      </label>

      <template v-if="auth.user?.role === 'buyer'">
        <h3 class="sec-title">{{ t("profile.sectionLeads") }}</h3>
        <label>
          <span>{{ t("profile.leadsApiKey") }}</span>
          <input v-model="form.leadsApiKey" type="text" class="mono" autocomplete="off" />
        </label>
        <p class="hint">{{ t("profile.leadsApiKeyHint") }}</p>
        <label>
          <span>{{ t("users.webhook") }}</span>
          <input v-model="form.leadWebhookUrl" type="url" class="mono" placeholder="https://…" />
        </label>
        <div class="row-btns">
          <button type="button" class="btn ghost" :disabled="regenBusy" @click="regenKey">
            {{ regenBusy ? "…" : t("profile.regenLeadsKey") }}
          </button>
        </div>
      </template>

      <div class="actions">
        <button type="submit" class="btn primary" :disabled="saving">
          {{ saving ? "…" : t("common.save") }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue"
import { useI18n } from "vue-i18n"
import api from "../api/http"
import { useAuthStore } from "../stores/auth"

const { t } = useI18n()
const auth = useAuthStore()

const loading = ref(true)
const saving = ref(false)
const uploading = ref(false)
const regenBusy = ref(false)
const banner = ref("")
const bannerType = ref("ok")
const pendingFile = ref(null)
const previewUrl = ref("")

const form = reactive({
  email: "",
  name: "",
  password: "",
  avatarUrl: "",
  profileFirstName: "",
  profileLastName: "",
  telegramUsername: "",
  telegramId: "",
  bio: "",
  contactPhone: "",
  trafficSources: "",
  leadsApiKey: "",
  leadWebhookUrl: "",
})

const initials = computed(() => {
  const n = (form.name || form.email || "?").trim()
  return n.slice(0, 2).toUpperCase()
})

function showBanner(msg, type = "ok") {
  banner.value = msg
  bannerType.value = type
  setTimeout(() => {
    banner.value = ""
  }, 5000)
}

async function load() {
  loading.value = true
  try {
    // #region agent log
    fetch(
      "http://127.0.0.1:7932/ingest/62c69b65-781f-4096-9acb-706ba4eba44f",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Debug-Session-Id": "dddf25",
        },
        body: JSON.stringify({
          sessionId: "dddf25",
          location: "ProfileView.vue:load",
          message: "Profile load started",
          data: {
            role: auth.user?.role,
          },
          timestamp: Date.now(),
        }),
      },
    ).catch(() => {})
    // #endregion
    const { data } = await api.get("/auth/profile")
    form.email = data.email || ""
    form.name = data.name || ""
    form.password = ""
    form.avatarUrl = data.avatarUrl || ""
    form.profileFirstName = data.profileFirstName || ""
    form.profileLastName = data.profileLastName || ""
    form.telegramUsername = data.telegramUsername || ""
    form.telegramId = data.telegramId || ""
    form.bio = data.bio || ""
    form.contactPhone = data.contactPhone || ""
    form.trafficSources = data.trafficSources || ""
    form.leadsApiKey = data.role === "buyer" && data.leadsApiKey ? data.leadsApiKey : ""
    form.leadWebhookUrl = data.role === "buyer" && data.leadWebhookUrl ? data.leadWebhookUrl : ""
    auth.patchUser({
      id: data.id,
      email: data.email,
      name: data.name,
      role: data.role,
      avatarUrl: data.avatarUrl ?? null,
      ...(data.telegramId != null ? { telegramId: data.telegramId } : {}),
    })
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("profile.loadError"), "error")
    // #region agent log
    fetch(
      "http://127.0.0.1:7932/ingest/62c69b65-781f-4096-9acb-706ba4eba44f",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Debug-Session-Id": "dddf25",
        },
        body: JSON.stringify({
          sessionId: "dddf25",
          location: "ProfileView.vue:load",
          message: "Profile load failed",
          data: {
            status: e?.response?.status,
            hasServerMessage: !!e?.response?.data?.message,
          },
          timestamp: Date.now(),
        }),
      },
    ).catch(() => {})
    // #endregion
  } finally {
    loading.value = false
  }
}

function onFile(ev) {
  const f = ev.target.files?.[0]
  pendingFile.value = f || null
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ""
  }
  if (f) {
    previewUrl.value = URL.createObjectURL(f)
  }
}

async function uploadAvatar() {
  if (!pendingFile.value) return
  uploading.value = true
  try {
    const fd = new FormData()
    fd.append("file", pendingFile.value)
    const { data } = await api.post("/me/avatar", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    form.avatarUrl = data.avatarUrl || ""
    auth.patchUser({ avatarUrl: data.user?.avatarUrl ?? data.avatarUrl ?? null })
    pendingFile.value = null
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = ""
    }
    showBanner(t("profile.saved"))
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || String(e), "error")
  } finally {
    uploading.value = false
  }
}

async function regenKey() {
  if (!confirm(t("profile.regenConfirm"))) return
  regenBusy.value = true
  try {
    const { data } = await api.post("/me/regenerate-leads-key")
    form.leadsApiKey = data.leadsApiKey || ""
    showBanner(t("profile.regenOk"))
  } catch (e) {
    showBanner(
      e.response?.data?.message || e.message || String(e),
      "error",
    )
  } finally {
    regenBusy.value = false
  }
}

async function saveProfile() {
  saving.value = true
  try {
    const body = {
      email: form.email.trim(),
      name: form.name.trim() || undefined,
      profileFirstName: form.profileFirstName.trim() || undefined,
      profileLastName: form.profileLastName.trim() || undefined,
      telegramUsername: form.telegramUsername.trim().replace(/^@+/, "") || undefined,
      telegramId: form.telegramId.trim(),
      bio: form.bio.trim() || undefined,
      contactPhone: form.contactPhone.trim() || undefined,
      trafficSources: form.trafficSources.trim() || undefined,
    }
    if (form.password.trim()) {
      body.password = form.password.trim()
    }
    if (auth.user?.role === "buyer") {
      body.leadsApiKey = form.leadsApiKey.trim()
      body.leadWebhookUrl = form.leadWebhookUrl.trim() || undefined
    }
    const { data } = await api.patch("/me", body)
    form.password = ""
    if (data.leadsApiKey) {
      form.leadsApiKey = data.leadsApiKey
    }
    auth.patchUser({
      email: data.email,
      name: data.name,
      avatarUrl: data.avatarUrl ?? null,
      ...(data.telegramId != null ? { telegramId: data.telegramId } : {}),
    })
    showBanner(t("profile.saved"))
  } catch (e) {
    showBanner(
      Array.isArray(e.response?.data?.message)
        ? e.response.data.message.join(", ")
        : e.response?.data?.message || e.message || String(e),
      "error",
    )
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  max-width: 560px;
}
.title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
  color: var(--ams-text);
}
.lead {
  color: var(--ams-muted);
  margin: 0;
  font-size: 0.95rem;
}
.sec-title {
  margin: 1.25rem 0 0.5rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ams-text);
}
.sec-title:first-of-type {
  margin-top: 0;
}
.hint {
  margin: -0.25rem 0 0.35rem;
  font-size: 0.8rem;
  color: var(--ams-muted);
}
.banner {
  padding: 0.65rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
}
.banner.ok {
  background: color-mix(in srgb, var(--ams-accent) 18%, transparent);
  color: var(--ams-text);
}
.banner.error {
  background: color-mix(in srgb, #f4212e 22%, transparent);
  color: var(--ams-text);
}
.panel {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1.25rem;
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 12px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
input[type="email"],
input[type="text"],
input[type="password"],
input[type="url"],
input[type="tel"],
textarea {
  padding: 0.55rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
  font-size: 0.95rem;
  font-family: inherit;
}
textarea {
  resize: vertical;
  min-height: 4rem;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 0.86rem;
}
.avatar-block {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
}
.avatar-wrap {
  width: 88px;
  height: 88px;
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
.avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--ams-accent) 25%, var(--ams-panel));
  font-weight: 700;
  font-size: 1.25rem;
  color: var(--ams-text);
}
.avatar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}
.file-label input {
  display: none;
}
.row-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.actions {
  margin-top: 0.25rem;
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
  cursor: pointer;
  border: 1px solid transparent;
  text-decoration: none;
}
.btn.primary {
  background: var(--ams-accent);
  color: #fff;
  border-color: transparent;
}
.btn.primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn.ghost {
  background: transparent;
  border-color: var(--ams-border);
  color: var(--ams-text);
}
.btn.ghost:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.muted {
  color: var(--ams-muted);
}
</style>
