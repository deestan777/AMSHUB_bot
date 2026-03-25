<template>
  <div class="page">
    <h2 class="title">{{ t("users.title") }}</h2>
    <p class="lead">{{ t("users.lead") }}</p>

    <section v-if="banner" class="banner" :class="bannerType">{{ banner }}</section>

    <section class="panel">
      <div class="toolbar ams-sticky-in-panel">
        <button type="button" class="btn primary" @click="openCreate">{{ t("users.addUser") }}</button>
        <button type="button" class="btn ghost" :disabled="loading" @click="refetchUsers">
          {{ t("common.refresh") }}
        </button>
        <span v-if="loading" class="muted">{{ t("common.loading") }}</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t("users.colId") }}</th>
              <th>{{ t("users.colEmail") }}</th>
              <th>{{ t("users.colName") }}</th>
              <th>{{ t("users.colRole") }}</th>
              <th>{{ t("users.colChannels") }}</th>
              <th>{{ t("users.colLeadsApi") }}</th>
              <th>{{ t("users.telegramId") }}</th>
              <th>{{ t("users.colCreated") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in rows" :key="u.id">
              <td>{{ u.id }}</td>
              <td>
                <router-link class="tbl-link" :to="{ name: 'user-profile', params: { id: String(u.id) } }">
                  {{ u.email }}
                </router-link>
              </td>
              <td>
                <router-link
                  v-if="u.name"
                  class="tbl-link"
                  :to="{ name: 'user-profile', params: { id: String(u.id) } }"
                >
                  {{ u.name }}
                </router-link>
                <span v-else class="muted">—</span>
              </td>
              <td><span class="pill" :class="u.role">{{ u.role }}</span></td>
              <td class="channels-cell">
                <template v-if="u.role === 'buyer'">
                  <span v-if="u.buyerFbEnabled !== false" class="ch-pill">FB</span>
                  <span v-if="u.buyerGoogleEnabled !== false" class="ch-pill ch-pill--ga">GA</span>
                  <span v-if="u.buyerNoSourceEnabled !== false" class="ch-pill ch-pill--ns">{{
                    t("users.channelNoSourceShort")
                  }}</span>
                  <span
                    v-if="
                      u.buyerFbEnabled === false &&
                      u.buyerGoogleEnabled === false &&
                      u.buyerNoSourceEnabled === false
                    "
                    class="muted"
                    >—</span
                  >
                </template>
                <span v-else class="muted">—</span>
              </td>
              <td class="cell-api">
                <template v-if="u.role === 'buyer'">
                  <template v-if="u.leadsApiKey">
                    <code class="mono key-line">{{ maskKey(u.leadsApiKey) }}</code>
                    <div class="api-actions">
                      <button type="button" class="btn tiny" @click="copyKey(u.leadsApiKey)">
                        {{ t("users.copyKey") }}
                      </button>
                      <button type="button" class="btn tiny" @click="regenKey(u)">
                        {{ t("users.newKey") }}
                      </button>
                      <router-link
                        class="btn tiny linkish"
                        :to="{ name: 'leads', query: { ownerId: String(u.id) } }"
                        >{{ t("users.openLeads") }}</router-link
                      >
                      <router-link
                        v-if="u.buyerFbEnabled !== false"
                        class="btn tiny linkish"
                        :to="{ name: 'facebook', query: { ownerId: String(u.id) } }"
                        >{{ t("users.openFb") }}</router-link
                      >
                      <router-link
                        v-if="u.buyerGoogleEnabled !== false"
                        class="btn tiny linkish"
                        :to="{ name: 'google', query: { ownerId: String(u.id) } }"
                        >{{ t("users.openGa") }}</router-link
                      >
                    </div>
                  </template>
                  <span v-else class="muted">{{ t("users.noApiKey") }}</span>
                </template>
                <span v-else class="muted">—</span>
              </td>
              <td class="mono">{{ u.telegramId || "—" }}</td>
              <td>{{ formatDate(u.createdAt) }}</td>
              <td class="actions">
                <button type="button" class="btn tiny" @click="openEdit(u)">{{ t("common.edit") }}</button>
                <button
                  type="button"
                  class="btn tiny danger"
                  :disabled="u.id === currentUserId"
                  @click="removeUser(u)"
                >
                  {{ t("users.delete") }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!loading && !rows.length" class="muted">{{ t("users.emptyList") }}</p>
    </section>

    <!-- Створення -->
    <div v-if="mode === 'create'" class="modal-backdrop" @click.self="closeModal">
      <div class="modal wide">
        <h4>{{ t("users.createTitle") }}</h4>
        <form @submit.prevent="submitCreate">
          <label>
            <span>{{ t("profile.email") }}</span>
            <input v-model="createForm.email" type="email" required autocomplete="off" />
          </label>
          <label>
            <span>{{ t("login.password") }}</span>
            <input v-model="createForm.password" type="password" required minlength="6" autocomplete="new-password" />
          </label>
          <label>
            <span>{{ t("profile.name") }}</span>
            <input v-model="createForm.name" type="text" />
          </label>
          <label>
            <span>{{ t("users.roleLabel") }}</span>
            <select v-model="createForm.role">
              <option value="buyer">{{ t("users.roleBuyer") }}</option>
              <option value="admin">{{ t("users.roleAdmin") }}</option>
            </select>
          </label>
          <label>
            <span>{{ t("users.telegramOptional") }}</span>
            <input
              v-model="createForm.telegramId"
              type="text"
              :placeholder="t('users.telegramDigitsOnly')"
            />
          </label>
          <div v-if="createForm.role === 'buyer'" class="buyer-channels">
            <span class="field-label">{{ t("users.buyerChannels") }}</span>
            <label class="chk-row">
              <input v-model="createForm.buyerFbEnabled" type="checkbox" />
              <span>{{ t("users.channelFacebook") }}</span>
            </label>
            <label class="chk-row">
              <input v-model="createForm.buyerGoogleEnabled" type="checkbox" />
              <span>{{ t("users.channelGoogle") }}</span>
            </label>
            <label class="chk-row">
              <input v-model="createForm.buyerNoSourceEnabled" type="checkbox" />
              <span>{{ t("users.channelNoSource") }}</span>
            </label>
          </div>
          <label v-if="createForm.role === 'buyer'">
            <span>{{ t("users.webhook") }}</span>
            <input
              v-model="createForm.leadWebhookUrl"
              type="url"
              class="mono-input"
              placeholder="https://…"
            />
          </label>
          <label v-if="createForm.role === 'buyer'">
            <span>{{ t("users.quota") }}</span>
            <input
              v-model.number="createForm.monthlyLeadQuota"
              type="number"
              min="0"
              placeholder="—"
            />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn ghost" @click="closeModal">{{ t("common.cancel") }}</button>
            <button type="submit" class="btn primary" :disabled="saving">{{ t("users.createSubmit") }}</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Редагування -->
    <div v-if="mode === 'edit' && editForm" class="modal-backdrop" @click.self="closeModal">
      <div class="modal wide">
        <h4>{{ t("users.editTitle", { id: editForm.id }) }}</h4>
        <form @submit.prevent="submitEdit">
          <label>
            <span>{{ t("profile.email") }}</span>
            <input v-model="editForm.email" type="email" required />
          </label>
          <label>
            <span>{{ t("users.passwordKeepHint") }}</span>
            <input v-model="editForm.password" type="password" minlength="6" autocomplete="new-password" />
          </label>
          <label>
            <span>{{ t("profile.name") }}</span>
            <input v-model="editForm.name" type="text" />
          </label>
          <label>
            <span>{{ t("users.roleLabel") }}</span>
            <select v-model="editForm.role">
              <option value="buyer">{{ t("users.roleBuyer") }}</option>
              <option value="admin">{{ t("users.roleAdmin") }}</option>
            </select>
          </label>
          <label>
            <span>{{ t("users.telegramId") }}</span>
            <input
              v-model="editForm.telegramId"
              type="text"
              :placeholder="t('users.telegramClearHint')"
            />
          </label>
          <div v-if="editForm.role === 'buyer'" class="buyer-channels">
            <span class="field-label">{{ t("users.buyerChannels") }}</span>
            <label class="chk-row">
              <input v-model="editForm.buyerFbEnabled" type="checkbox" />
              <span>{{ t("users.channelFacebook") }}</span>
            </label>
            <label class="chk-row">
              <input v-model="editForm.buyerGoogleEnabled" type="checkbox" />
              <span>{{ t("users.channelGoogle") }}</span>
            </label>
            <label class="chk-row">
              <input v-model="editForm.buyerNoSourceEnabled" type="checkbox" />
              <span>{{ t("users.channelNoSource") }}</span>
            </label>
          </div>
          <label v-if="editForm.role === 'buyer'">
            <span>{{ t("users.webhook") }}</span>
            <input
              v-model="editForm.leadWebhookUrl"
              type="url"
              class="mono-input"
              placeholder="https://…"
            />
          </label>
          <label v-if="editForm.role === 'buyer'">
            <span>{{ t("users.quota") }}</span>
            <input
              v-model.number="editForm.monthlyLeadQuota"
              type="number"
              min="0"
              placeholder="—"
            />
          </label>
          <label v-if="editForm.role === 'buyer'">
            <span>{{ t("users.leadsApiKey") }}</span>
            <input
              v-model="editForm.leadsApiKey"
              type="text"
              autocomplete="off"
              class="mono-input"
              :placeholder="t('users.leadsApiKeyPlaceholder')"
            />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn ghost" @click="closeModal">{{ t("common.cancel") }}</button>
            <button type="submit" class="btn primary" :disabled="saving">{{ t("common.save") }}</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from "vue"
import { useQuery, useQueryClient } from "@tanstack/vue-query"
import { useI18n } from "vue-i18n"
import api from "../api/http"
import { useAuthStore } from "../stores/auth"

const { t, locale } = useI18n()
const queryClient = useQueryClient()
const auth = useAuthStore()

const saving = ref(false)
const banner = ref("")
const bannerType = ref("ok")
const mode = ref("") // '' | 'create' | 'edit'

function showBanner(msg, type = "ok") {
  banner.value = msg
  bannerType.value = type
  setTimeout(() => {
    banner.value = ""
  }, 6000)
}

const usersQuery = useQuery({
  queryKey: ["users"],
  queryFn: async () => {
    try {
      const { data } = await api.get("/users")
      return Array.isArray(data) ? data : []
    } catch (e) {
      showBanner(e.response?.data?.message || e.message || t("users.errorLoad"), "error")
      throw e
    }
  },
})
const rows = computed(() => usersQuery.data.value ?? [])
const loading = computed(() => usersQuery.isFetching.value)

function refetchUsers() {
  return usersQuery.refetch()
}

const createForm = reactive({
  email: "",
  password: "",
  name: "",
  role: "buyer",
  telegramId: "",
  leadWebhookUrl: "",
  monthlyLeadQuota: "",
  buyerFbEnabled: true,
  buyerGoogleEnabled: true,
  buyerNoSourceEnabled: true,
})

const editForm = ref(null)

const currentUserId = computed(() => auth.user?.id ?? null)

function formatDate(v) {
  if (!v) return "—"
  const map = { uk: "uk-UA", en: "en-US", de: "de-DE", ru: "ru-RU", ka: "ka-GE" }
  const tag = map[locale.value] || "en-US"
  try {
    return new Date(v).toLocaleString(tag)
  } catch {
    return String(v)
  }
}

function closeModal() {
  mode.value = ""
  editForm.value = null
}

function openCreate() {
  createForm.email = ""
  createForm.password = ""
  createForm.name = ""
  createForm.role = "buyer"
  createForm.telegramId = ""
  createForm.leadWebhookUrl = ""
  createForm.monthlyLeadQuota = ""
  createForm.buyerFbEnabled = true
  createForm.buyerGoogleEnabled = true
  createForm.buyerNoSourceEnabled = true
  mode.value = "create"
}

function openEdit(u) {
  editForm.value = {
    id: u.id,
    email: u.email,
    password: "",
    name: u.name || "",
    role: u.role,
    telegramId: u.telegramId || "",
    leadsApiKey: u.role === "buyer" ? u.leadsApiKey || "" : "",
    leadWebhookUrl: u.role === "buyer" ? u.leadWebhookUrl || "" : "",
    monthlyLeadQuota:
      u.role === "buyer" && u.monthlyLeadQuota != null ? u.monthlyLeadQuota : "",
    buyerFbEnabled: u.role === "buyer" ? u.buyerFbEnabled !== false : true,
    buyerGoogleEnabled: u.role === "buyer" ? u.buyerGoogleEnabled !== false : true,
    buyerNoSourceEnabled: u.role === "buyer" ? u.buyerNoSourceEnabled !== false : true,
  }
  mode.value = "edit"
}

async function submitCreate() {
  if (
    createForm.role === "buyer" &&
    !createForm.buyerFbEnabled &&
    !createForm.buyerGoogleEnabled &&
    !createForm.buyerNoSourceEnabled
  ) {
    showBanner(t("users.channelsNeedOne"), "error")
    return
  }
  saving.value = true
  try {
    const body = {
      username: createForm.email.trim(),
      email: createForm.email.trim(),
      password: createForm.password,
      role: createForm.role,
    }
    const name = createForm.name.trim()
    if (name) body.name = name
    const tid = createForm.telegramId.trim()
    if (tid) body.telegramId = tid
    if (createForm.role === "buyer") {
      body.buyerFbEnabled = !!createForm.buyerFbEnabled
      body.buyerGoogleEnabled = !!createForm.buyerGoogleEnabled
      body.buyerNoSourceEnabled = !!createForm.buyerNoSourceEnabled
      const w = (createForm.leadWebhookUrl || "").trim()
      if (w) body.leadWebhookUrl = w
      const q = createForm.monthlyLeadQuota
      if (q !== "" && q != null && !Number.isNaN(Number(q))) {
        body.monthlyLeadQuota = Number(q)
      }
    }
    await api.post("/users", body)
    showBanner(t("users.createdOk"))
    closeModal()
    await queryClient.invalidateQueries({ queryKey: ["users"] })
  } catch (e) {
    showBanner(
      Array.isArray(e.response?.data?.message)
        ? e.response.data.message.join(", ")
        : e.response?.data?.message || e.message || t("users.errorGeneric"),
      "error",
    )
  } finally {
    saving.value = false
  }
}

async function submitEdit() {
  if (!editForm.value) return
  const f = editForm.value
  if (
    f.role === "buyer" &&
    !f.buyerFbEnabled &&
    !f.buyerGoogleEnabled &&
    !f.buyerNoSourceEnabled
  ) {
    showBanner(t("users.channelsNeedOne"), "error")
    return
  }
  saving.value = true
  try {
    const body = {
      username: f.email.trim(),
      email: f.email.trim(),
      name: f.name.trim() || null,
      role: f.role,
      telegramId: f.telegramId.trim() || null,
    }
    if (f.password.trim()) {
      body.password = f.password.trim()
    }
    if (f.role === "buyer") {
      body.buyerFbEnabled = !!f.buyerFbEnabled
      body.buyerGoogleEnabled = !!f.buyerGoogleEnabled
      body.buyerNoSourceEnabled = !!f.buyerNoSourceEnabled
      const k = (f.leadsApiKey || "").trim()
      body.leadsApiKey = k === "" ? null : k
      const w = (f.leadWebhookUrl || "").trim()
      body.leadWebhookUrl = w === "" ? null : w
      const q = f.monthlyLeadQuota
      if (q === "" || q === null || q === undefined || Number.isNaN(Number(q))) {
        body.monthlyLeadQuota = null
      } else {
        body.monthlyLeadQuota = Number(q)
      }
    }
    await api.patch(`/users/${f.id}`, body)
    showBanner(t("users.savedOk"))
    closeModal()
    await queryClient.invalidateQueries({ queryKey: ["users"] })
  } catch (e) {
    showBanner(
      Array.isArray(e.response?.data?.message)
        ? e.response.data.message.join(", ")
        : e.response?.data?.message || e.message || t("users.errorGeneric"),
      "error",
    )
  } finally {
    saving.value = false
  }
}

async function removeUser(u) {
  if (u.id === currentUserId.value) return
  if (!confirm(t("users.confirmDelete", { email: u.email }))) return
  try {
    await api.delete(`/users/${u.id}`)
    showBanner(t("users.deletedOk"))
    await queryClient.invalidateQueries({ queryKey: ["users"] })
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("users.errorDelete"), "error")
  }
}

function maskKey(k) {
  if (!k || k.length < 10) return "••••"
  return `${k.slice(0, 6)}…${k.slice(-4)}`
}

async function copyKey(k) {
  try {
    await navigator.clipboard.writeText(k)
    showBanner(t("users.keyCopied"))
  } catch {
    showBanner(t("users.copyFailed"), "error")
  }
}

async function regenKey(u) {
  if (!confirm(t("users.regenKeyConfirm", { email: u.email }))) return
  saving.value = true
  try {
    await api.post(`/users/${u.id}/regenerate-leads-key`)
    showBanner(t("users.keyUpdated"))
    await queryClient.invalidateQueries({ queryKey: ["users"] })
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("users.errorGeneric"), "error")
  } finally {
    saving.value = false
  }
}

</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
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
.tbl-link {
  color: var(--ams-accent);
  text-decoration: none;
}
.tbl-link:hover {
  text-decoration: underline;
}
.panel {
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 10px;
  padding: 1rem 1.25rem;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 1rem;
}
.table-wrap {
  overflow-x: auto;
}
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}
.table th,
.table td {
  text-align: left;
  padding: 0.5rem 0.6rem;
  border-bottom: 1px solid var(--ams-border);
}
.table th {
  color: var(--ams-muted);
  font-weight: 500;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 0.78rem;
}
.pill {
  font-size: 0.75rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  text-transform: lowercase;
}
.pill.admin {
  background: rgba(244, 33, 46, 0.15);
  color: #f4212e;
}
.pill.buyer {
  background: rgba(29, 155, 240, 0.12);
  color: #1d9bf0;
}
.field-label {
  display: block;
  font-size: 0.78rem;
  color: var(--ams-muted);
  margin-bottom: 0.35rem;
}
.buyer-channels {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.75rem;
}
.chk-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  cursor: pointer;
}
.channels-cell {
  font-size: 0.82rem;
}
.ch-pill {
  display: inline-block;
  margin-right: 0.35rem;
  padding: 0.12rem 0.4rem;
  border-radius: 4px;
  background: rgba(29, 155, 240, 0.2);
  color: #1d9bf0;
  font-weight: 600;
  font-size: 0.72rem;
}
.ch-pill--ga {
  background: rgba(46, 155, 111, 0.22);
  color: #3ecf9b;
}
.ch-pill--ns {
  background: color-mix(in srgb, var(--ams-muted) 28%, transparent);
  color: var(--ams-text);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.cell-api {
  max-width: 280px;
  font-size: 0.8rem;
}
.key-line {
  display: block;
  margin-bottom: 0.35rem;
  color: var(--ams-text);
  word-break: break-all;
}
.api-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
}
.btn.linkish {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}
.muted {
  color: var(--ams-muted);
  font-size: 0.9rem;
}
.banner {
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
}
.banner.ok {
  background: color-mix(in srgb, #00ba7c 14%, transparent);
  border: 1px solid color-mix(in srgb, #00ba7c 35%, transparent);
  color: var(--ams-text);
}
.banner.error {
  background: color-mix(in srgb, #f4212e 14%, transparent);
  border: 1px solid color-mix(in srgb, #f4212e 35%, transparent);
  color: var(--ams-text);
}
.btn {
  cursor: pointer;
  border: none;
  border-radius: 8px;
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn.primary {
  background: #1d9bf0;
  color: #fff;
}
.btn.ghost {
  background: transparent;
  color: var(--ams-muted);
  border: 1px solid var(--ams-border);
}
.btn.tiny {
  padding: 0.25rem 0.5rem;
  font-size: 0.78rem;
  background: color-mix(in srgb, var(--ams-muted) 18%, var(--ams-panel));
  color: var(--ams-text);
}
.btn.tiny.danger {
  background: rgba(244, 33, 46, 0.15);
  color: #f4212e;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: color-mix(in srgb, #000 55%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 1rem;
}
.modal {
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 12px;
  padding: 1.25rem;
  width: 100%;
  max-width: 440px;
}
.modal.wide {
  max-width: 480px;
}
.modal h4 {
  margin: 0 0 1rem;
  color: var(--ams-text);
}
.modal label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.85rem;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.modal input,
.modal select {
  padding: 0.5rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
}
.modal .mono-input {
  font-family: ui-monospace, monospace;
  font-size: 0.82rem;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
</style>
