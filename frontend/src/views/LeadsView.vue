<template>
  <div class="page ams-fade-in">
    <h2 class="title">{{ t("leads.title") }}</h2>
    <p class="lead" v-html="leadHintHtml"></p>

    <section v-if="errText" class="banner error">{{ errText }}</section>

    <section class="panel">
      <div class="ams-sticky-in-panel">
        <div class="toolbar">
          <template v-if="auth.isAdmin">
            <label class="inline">
              <span>{{ t("leads.buyer") }}</span>
              <select v-model="filterOwnerId" class="ctl-select" @change="applyFilter">
                <option value="">{{ t("leads.all") }}</option>
                <option value="__unassigned__">{{ t("leads.unassigned") }}</option>
                <option v-for="u in buyers" :key="u.id" :value="String(u.id)">
                  {{ u.email }} ({{ u.id }})
                </option>
              </select>
            </label>
            <label class="inline grow">
              <span>{{ t("common.search") }}</span>
              <input
                v-model="searchInput"
                type="search"
                class="search-inp"
                :placeholder="t('leads.searchPlaceholder')"
              />
            </label>
          </template>
          <label class="inline">
            <span>{{ t("leads.trafficFilter") }}</span>
            <select
              class="ctl-select"
              :value="trafficFromRoute"
              @change="onTrafficFilter($event.target.value)"
            >
              <option value="">{{ t("leads.trafficAll") }}</option>
              <option value="facebook">{{ t("leads.trafficFacebook") }}</option>
              <option value="google">{{ t("leads.trafficGoogle") }}</option>
              <option v-if="auth.buyerNoSourceEnabled" value="nosource">
                {{ t("leads.trafficNoSource") }}
              </option>
            </select>
          </label>
          <button
            type="button"
            class="btn primary ams-btn-anim"
            :disabled="isFetching"
            @click="() => refetch()"
          >
            {{ t("common.refresh") }}
          </button>
          <button
            v-if="auth.isAdmin || auth.isLoggedIn"
            type="button"
            class="btn ghost ams-btn-anim"
            @click="exportCsv"
          >
            {{ t("leads.exportCsv") }}
          </button>
          <span v-if="isFetching" class="muted anim-pulse">{{ t("common.loading") }}</span>
        </div>

        <div class="toolbar filters-secondary">
          <label class="inline grow">
            <span>{{ t("leads.filterDomain") }}</span>
            <input
              v-model="advDomainInput"
              type="text"
              class="search-inp"
              :placeholder="t('leads.filterDomainPh')"
            />
          </label>
          <label class="inline">
            <span>{{ t("leads.filterDateFrom") }}</span>
            <input v-model="advDateFromInput" type="date" class="ctl-select" />
          </label>
          <label class="inline">
            <span>{{ t("leads.filterDateTo") }}</span>
            <input v-model="advDateToInput" type="date" class="ctl-select" />
          </label>
          <label class="inline">
            <span>{{ t("leads.filterGeo") }}</span>
            <input
              v-model="advGeoInput"
              type="text"
              class="ctl-select"
              :placeholder="t('leads.filterIsoHint')"
            />
          </label>
          <label class="inline">
            <span>{{ t("leads.filterLangCountry") }}</span>
            <input
              v-model="advLangCountryInput"
              type="text"
              class="ctl-select"
              :placeholder="t('leads.filterIsoHint')"
            />
          </label>
          <label class="inline">
            <span>{{ t("leads.filterPhoneCountry") }}</span>
            <input
              v-model="advPhoneCountryInput"
              type="text"
              class="ctl-select"
              :placeholder="t('leads.filterIsoHint')"
            />
          </label>
          <button type="button" class="btn ghost ams-btn-anim" @click="clearAdvFilters">
            {{ t("leads.clearAdvFilters") }}
          </button>
        </div>

        <div v-if="total != null" class="pager-top muted">
          {{ t("leads.total") }}: {{ total }} · {{ t("common.page") }} {{ page }} /
          {{ totalPages }} · {{ t("leads.perPage") }}
          <select v-model.number="limit" class="limit-sel" @change="page = 1">
            <option :value="15">15</option>
            <option :value="25">25</option>
            <option :value="50">50</option>
          </select>
        </div>
      </div>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>ID</th>
              <th v-if="auth.isAdmin">{{ t("leads.buyer") }}</th>
              <th>{{ t("leads.status") }}</th>
              <th>{{ t("leads.name") }}</th>
              <th>{{ t("leads.email") }}</th>
              <th>{{ t("leads.phone") }}</th>
              <th>{{ t("leads.flags") }}</th>
              <th>{{ t("leads.ip") }}</th>
              <th>{{ t("leads.domain") }}</th>
              <th>{{ t("leads.created") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <template v-for="r in rows" :key="r.id">
              <tr>
                <td>{{ r.id }}</td>
                <td v-if="auth.isAdmin" class="mono">
                  <template v-if="r.owner?.id">
                    <router-link class="link" :to="{ name: 'leads', query: { ownerId: r.owner.id } }">
                      {{ r.owner?.email || r.owner.id }}
                    </router-link>
                    <div class="cross">
                      <router-link
                        class="link tiny"
                        :to="{ name: 'facebook', query: { ownerId: r.owner.id } }"
                        >FB</router-link
                      >
                      ·
                      <router-link
                        class="link tiny"
                        :to="{ name: 'google', query: { ownerId: r.owner.id } }"
                        >GA</router-link
                      >
                    </div>
                  </template>
                  <template v-else>
                    <router-link class="link" :to="{ name: 'leads', query: { unassigned: '1' } }">
                      {{ t("leads.unassigned") }}
                    </router-link>
                    <div class="cross">
                      <router-link
                        class="link tiny"
                        :to="{ name: 'facebook', query: { unassigned: '1' } }"
                        >FB</router-link
                      >
                      ·
                      <router-link
                        class="link tiny"
                        :to="{ name: 'google', query: { unassigned: '1' } }"
                        >GA</router-link
                      >
                    </div>
                  </template>
                </td>
                <td>
                  <span class="pill-status" :class="r.status || 'new'">{{
                    statusLabel(r.status)
                  }}</span>
                  <button type="button" class="btn tiny ams-btn-anim" @click="openEdit(r)">
                    {{ t("common.edit") }}
                  </button>
                </td>
                <td>{{ r.fullName || "—" }}</td>
                <td>{{ r.email || "—" }}</td>
                <td>{{ r.phone || "—" }}</td>
                <td class="flags-cell">
                  <template v-if="r.display">
                    <div class="flag-row">
                      <span
                        v-if="r.display.geoFlag"
                        class="fi"
                        :title="flagTitle(t('leads.geoTitle'), r.display.geoCode)"
                        >{{ r.display.geoFlag }}</span
                      >
                      <span
                        v-if="r.display.phoneFlag"
                        class="fi"
                        :title="flagTitle(t('leads.phoneTitle'), r.display.phoneCode)"
                        >{{ r.display.phoneFlag }}</span
                      >
                      <span
                        v-if="r.display.langFlag"
                        class="fi"
                        :title="langTitle(t('leads.langTitle'), r.display.langCode)"
                        >{{ r.display.langFlag }}</span
                      >
                      <span
                        v-if="
                          r.display.landingLangFlag &&
                          r.display.landingLangFlag !== r.display.langFlag
                        "
                        class="fi"
                        :title="langTitle(t('leads.landLangTitle'), r.display.landingLangCode)"
                        >{{ r.display.landingLangFlag }}</span
                      >
                    </div>
                    <LeadTrafficBadges
                      v-if="r.display.utmIconKey || r.display.browserIconKey"
                      :utm-icon-key="r.display.utmIconKey"
                      :utm-icon-title="r.display.utmIconTitle"
                      :browser-icon-key="r.display.browserIconKey"
                      :browser-icon-title="r.display.browserIconTitle"
                    />
                    <div v-if="r.display.utmSummary" class="utm-mini" :title="r.display.utmSummary">
                      {{ r.display.utmSummary }}
                    </div>
                  </template>
                  <span v-else class="muted">—</span>
                </td>
                <td class="mono">{{ r.ipAddress || "—" }}</td>
                <td>{{ r.domain || "—" }}</td>
                <td>{{ formatDate(r.createdAt) }}</td>
                <td>
                  <button
                    v-if="r.additionalData && Object.keys(r.additionalData).length"
                    type="button"
                    class="btn tiny ams-btn-anim"
                    @click="toggleExtra(r.id)"
                  >
                    {{ expandedId === r.id ? t("leads.hideExtra") : t("leads.extra") }}
                  </button>
                  <span v-else class="muted">—</span>
                </td>
              </tr>
              <tr v-if="expandedId === r.id && r.additionalData" class="extra-row">
                <td :colspan="auth.isAdmin ? 11 : 10">
                  <pre class="json">{{ pretty(r.additionalData) }}</pre>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div v-if="totalPages > 1" class="pager">
        <button
          type="button"
          class="btn ghost ams-btn-anim"
          :disabled="page <= 1"
          @click="page--"
        >
          {{ t("common.prev") }}
        </button>
        <span class="muted">{{ page }} / {{ totalPages }}</span>
        <button
          type="button"
          class="btn ghost ams-btn-anim"
          :disabled="page >= totalPages"
          @click="page++"
        >
          {{ t("common.next") }}
        </button>
      </div>
      <p v-if="!isFetching && !rows.length" class="muted">{{ t("leads.noLeads") }}</p>
    </section>

    <div v-if="editRow" class="modal-backdrop" @click.self="editRow = null">
      <div class="modal">
        <h4>{{ t("leads.editLead") }} #{{ editRow.id }}</h4>
        <label class="modal-field">
          <span>{{ t("leads.status") }}</span>
          <select v-model="editStatus">
            <option value="new">{{ t("leadStatus.new") }}</option>
            <option value="contacted">{{ t("leadStatus.contacted") }}</option>
            <option value="qualified">{{ t("leadStatus.qualified") }}</option>
            <option value="lost">{{ t("leadStatus.lost") }}</option>
            <option value="spam">{{ t("leadStatus.spam") }}</option>
          </select>
        </label>
        <label class="modal-field">
          <span>{{ t("leads.notes") }}</span>
          <textarea v-model="editNotes" rows="4" />
        </label>
        <div class="modal-actions">
          <button type="button" class="btn ghost" @click="editRow = null">{{ t("common.cancel") }}</button>
          <button type="button" class="btn primary" :disabled="patchMut.isPending" @click="saveEdit">
            {{ t("common.save") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue"
import { useRoute, useRouter } from "vue-router"
import { useQuery, useMutation, useQueryClient } from "@tanstack/vue-query"
import { useI18n } from "vue-i18n"
import api from "../api/http"
import { useAuthStore } from "../stores/auth"
import LeadTrafficBadges from "../components/LeadTrafficBadges.vue"

const { t, locale } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const qc = useQueryClient()

const leadHintHtml = computed(() => {
  const s = t("leads.lead")
  return s
    .replace(/x-api-key/g, "<code>x-api-key</code>")
    .replace(/LEADS_API_KEY/g, "<code>LEADS_API_KEY</code>")
})

const filterOwnerId = ref("")
const searchInput = ref("")
const searchQ = ref("")
const page = ref(1)
const limit = ref(25)
const expandedId = ref(null)
const editRow = ref(null)
const editStatus = ref("new")
const editNotes = ref("")

const trafficFromRoute = computed(() => {
  const tr = route.query.traffic
  if (tr === "facebook" || tr === "google") return tr
  if (tr === "nosource" && auth.buyerNoSourceEnabled) return tr
  return ""
})

const advDomainInput = ref("")
const advDateFromInput = ref("")
const advDateToInput = ref("")
const advGeoInput = ref("")
const advLangCountryInput = ref("")
const advPhoneCountryInput = ref("")

function syncAdvFromRoute() {
  advDomainInput.value = route.query.domain ? String(route.query.domain) : ""
  advDateFromInput.value = route.query.dateFrom ? String(route.query.dateFrom) : ""
  advDateToInput.value = route.query.dateTo ? String(route.query.dateTo) : ""
  advGeoInput.value = route.query.geo ? String(route.query.geo) : ""
  advLangCountryInput.value = route.query.langCountry ? String(route.query.langCountry) : ""
  advPhoneCountryInput.value = route.query.phoneCountry
    ? String(route.query.phoneCountry)
    : ""
}

function flushAdvFilters() {
  const q = { ...route.query }
  const setOrDel = (key, val) => {
    const t = (val || "").trim()
    if (t) q[key] = t
    else delete q[key]
  }
  setOrDel("domain", advDomainInput.value)
  setOrDel("dateFrom", advDateFromInput.value)
  setOrDel("dateTo", advDateToInput.value)
  setOrDel("geo", advGeoInput.value)
  setOrDel("langCountry", advLangCountryInput.value)
  setOrDel("phoneCountry", advPhoneCountryInput.value)
  page.value = 1
  router.replace({ name: "leads", query: q })
}

function clearAdvFilters() {
  advDomainInput.value = ""
  advDateFromInput.value = ""
  advDateToInput.value = ""
  advGeoInput.value = ""
  advLangCountryInput.value = ""
  advPhoneCountryInput.value = ""
  const q = { ...route.query }
  delete q.domain
  delete q.dateFrom
  delete q.dateTo
  delete q.geo
  delete q.langCountry
  delete q.phoneCountry
  page.value = 1
  router.replace({ name: "leads", query: q })
}

/** Щоб watch не робив router.replace під час першого sync з URL */
const skipAdvFlush = ref(true)

let advTextDebounce = null
watch(
  [advDomainInput, advGeoInput, advLangCountryInput, advPhoneCountryInput],
  () => {
    if (skipAdvFlush.value) return
    clearTimeout(advTextDebounce)
    advTextDebounce = setTimeout(() => flushAdvFilters(), 450)
  },
)

watch([advDateFromInput, advDateToInput], () => {
  if (skipAdvFlush.value) return
  flushAdvFilters()
})

watch(
  () => [
    route.query.domain,
    route.query.dateFrom,
    route.query.dateTo,
    route.query.geo,
    route.query.langCountry,
    route.query.phoneCountry,
  ],
  () => syncAdvFromRoute(),
)

const listParams = computed(() => {
  const p = { page: page.value, limit: limit.value }
  if (auth.isAdmin && route.query.unassigned === "1") p.unassigned = "1"
  else if (auth.isAdmin && route.query.ownerId) p.ownerId = String(route.query.ownerId)
  if (auth.isAdmin && searchQ.value.trim()) p.q = searchQ.value.trim()
  const tr = route.query.traffic
  if (tr === "facebook" || tr === "google") p.traffic = tr
  else if (tr === "nosource" && auth.buyerNoSourceEnabled) p.traffic = tr
  if (route.query.domain) p.domain = String(route.query.domain)
  if (route.query.dateFrom) p.dateFrom = String(route.query.dateFrom)
  if (route.query.dateTo) p.dateTo = String(route.query.dateTo)
  if (route.query.geo) p.geo = String(route.query.geo)
  if (route.query.langCountry) p.langCountry = String(route.query.langCountry)
  if (route.query.phoneCountry) p.phoneCountry = String(route.query.phoneCountry)
  return p
})

function onTrafficFilter(v) {
  const q = { ...route.query }
  if (v === "facebook" || v === "google" || (v === "nosource" && auth.buyerNoSourceEnabled)) {
    q.traffic = v
  } else delete q.traffic
  page.value = 1
  router.replace({ name: "leads", query: q })
}

const buyersQuery = useQuery({
  queryKey: ["users", "buyers-list"],
  queryFn: async () => {
    const { data } = await api.get("/users")
    return Array.isArray(data) ? data.filter((u) => u.role === "buyer") : []
  },
  enabled: computed(() => auth.isAdmin),
  staleTime: 120_000,
})

const buyers = computed(() => buyersQuery.data.value ?? [])

const leadsQuery = useQuery({
  queryKey: computed(() => ["leads", listParams.value]),
  queryFn: async () => {
    const { data } = await api.get("/leads", { params: listParams.value })
    return data
  },
})

const rows = computed(() => leadsQuery.data.value?.items ?? [])
const total = computed(() => leadsQuery.data.value?.total ?? 0)
const isFetching = computed(() => leadsQuery.isFetching.value)
const errText = computed(() => {
  const e = leadsQuery.error.value
  return e ? e.response?.data?.message || e.message || String(e) : ""
})
const refetch = () => leadsQuery.refetch()

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))

const patchMut = useMutation({
  mutationFn: async ({ id, body }) => api.patch(`/leads/${id}`, body),
  onSuccess: () => qc.invalidateQueries({ queryKey: ["leads"] }),
})

function syncFilterFromRoute() {
  if (route.query.unassigned === "1") {
    filterOwnerId.value = "__unassigned__"
    return
  }
  const q = route.query.ownerId
  if (q === undefined || q === null || q === "") {
    filterOwnerId.value = ""
    return
  }
  filterOwnerId.value = String(q)
}

function applyFilter() {
  const q = { ...route.query }
  delete q.unassigned
  delete q.ownerId
  if (filterOwnerId.value === "__unassigned__") q.unassigned = "1"
  else if (filterOwnerId.value) q.ownerId = filterOwnerId.value
  router.replace({ name: "leads", query: q })
}

let searchDebounce = null
watch(searchInput, (v) => {
  if (!auth.isAdmin) return
  clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => {
    searchQ.value = v
    page.value = 1
  }, 320)
})
onUnmounted(() => {
  clearTimeout(searchDebounce)
  clearTimeout(advTextDebounce)
})

function openEdit(r) {
  editRow.value = r
  editStatus.value = r.status || "new"
  editNotes.value = r.notes || ""
}

function saveEdit() {
  if (!editRow.value) return
  patchMut.mutate(
    {
      id: editRow.value.id,
      body: { status: editStatus.value, notes: editNotes.value || null },
    },
    {
      onSuccess: () => {
        editRow.value = null
      },
    },
  )
}

const localeTag = computed(() => {
  const m = { uk: "uk-UA", en: "en-GB", de: "de-DE", ru: "ru-RU", ka: "ka-GE" }
  return m[locale.value] || "en-GB"
})

function formatDate(v) {
  if (!v) return "—"
  try {
    return new Date(v).toLocaleString(localeTag.value)
  } catch {
    return String(v)
  }
}

function pretty(obj) {
  try {
    return JSON.stringify(obj, null, 2)
  } catch {
    return String(obj)
  }
}

function toggleExtra(id) {
  expandedId.value = expandedId.value === id ? null : id
}

function flagTitle(kind, code) {
  return code ? `${kind}: ${code}` : kind
}

function langTitle(kind, code) {
  return code ? `${kind}: ${code}` : kind
}

function statusLabel(s) {
  const k = s || "new"
  const key = `leadStatus.${k}`
  const tr = t(key)
  return tr === key ? k : tr
}

async function exportCsv() {
  const params = { ...listParams.value }
  delete params.page
  delete params.limit
  try {
    const res = await api.get("/leads/export.csv", {
      params,
      responseType: "blob",
    })
    const blob = new Blob([res.data], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "leads-export.csv"
    a.click()
    URL.revokeObjectURL(url)
  } catch (e) {
    console.error(e)
  }
}

watch(
  () => [route.query.ownerId, route.query.unassigned],
  () => {
    syncFilterFromRoute()
    page.value = 1
  },
)

onMounted(() => {
  syncFilterFromRoute()
  syncAdvFromRoute()
  nextTick(() => {
    skipAdvFlush.value = false
  })
})
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  animation: ams-fade-in 0.35s ease-out;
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
  font-size: 0.9rem;
  line-height: 1.45;
}
.lead :deep(code) {
  font-size: 0.85em;
  background: var(--ams-bg);
  padding: 0.1em 0.35em;
  border-radius: 4px;
}
.panel {
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: var(--ams-radius);
  padding: 1rem 1.25rem;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: flex-end;
  margin-bottom: 1rem;
}
.toolbar.filters-secondary {
  padding-top: 0.5rem;
  margin-top: 0.25rem;
  border-top: 1px solid var(--ams-border);
}
.inline {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.inline.grow {
  flex: 1 1 200px;
}
.ctl-select,
.search-inp {
  min-width: 160px;
  padding: 0.45rem 0.6rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
}
.search-inp {
  width: 100%;
  box-sizing: border-box;
}
.pager-top,
.pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  margin-bottom: 0.75rem;
}
.limit-sel {
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
}
.table-wrap {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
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
  vertical-align: top;
  color: var(--ams-text);
}
.table th {
  color: var(--ams-muted);
  font-weight: 500;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 0.78rem;
}
.link {
  color: var(--ams-accent);
  text-decoration: none;
}
.link:hover {
  text-decoration: underline;
}
.link.tiny {
  font-size: 0.75rem;
}
.cross {
  margin-top: 0.25rem;
}
.flags-cell {
  max-width: 140px;
}
.flag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
  font-size: 1.15rem;
  line-height: 1.2;
}
.fi {
  cursor: default;
}
.utm-mini {
  margin-top: 0.25rem;
  font-size: 0.72rem;
  color: var(--ams-muted);
  line-height: 1.25;
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.extra-row td {
  background: color-mix(in srgb, var(--ams-bg) 88%, transparent);
}
.json {
  margin: 0;
  padding: 0.75rem;
  font-size: 0.78rem;
  overflow-x: auto;
  color: var(--ams-muted);
}
.muted {
  color: var(--ams-muted);
  font-size: 0.9rem;
}
.anim-pulse {
  animation: ams-pulse-soft 1.2s ease-in-out infinite;
}
.banner.error {
  background: rgba(244, 33, 46, 0.12);
  border: 1px solid rgba(244, 33, 46, 0.35);
  color: #f4212e;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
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
  background: var(--ams-accent);
  color: #fff;
}
.btn.ghost {
  background: transparent;
  color: var(--ams-accent);
  border: 1px solid var(--ams-border);
}
.btn.tiny {
  display: block;
  margin-top: 0.35rem;
  padding: 0.2rem 0.45rem;
  font-size: 0.72rem;
  background: color-mix(in srgb, var(--ams-text) 12%, transparent);
  color: var(--ams-text);
}
.pill-status {
  display: inline-block;
  font-size: 0.72rem;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  text-transform: lowercase;
  margin-bottom: 0.25rem;
}
.pill-status.new {
  background: color-mix(in srgb, var(--ams-accent) 20%, transparent);
  color: var(--ams-accent);
}
.pill-status.contacted {
  background: rgba(255, 193, 7, 0.2);
  color: #ffc107;
}
.pill-status.qualified {
  background: rgba(0, 186, 124, 0.2);
  color: #00ba7c;
}
.pill-status.lost,
.pill-status.spam {
  background: rgba(244, 33, 46, 0.15);
  color: #f4212e;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 1rem;
}
.modal {
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 12px;
  padding: 1.25rem;
  width: 100%;
  max-width: 420px;
}
.modal h4 {
  margin: 0 0 1rem;
  color: var(--ams-text);
}
.modal-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.85rem;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.modal-field select,
.modal-field textarea {
  padding: 0.5rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
</style>
