<template>
  <div class="page ams-fade-in">
    <h2 class="title">{{ t("buyerStats.title") }}</h2>
    <p class="lead">
      {{ t("buyerStats.lead") }}
    </p>

    <section v-if="loadError" class="banner error">{{ loadError }}</section>

    <section class="panel">
      <div class="toolbar ams-sticky-in-panel">
        <button type="button" class="btn primary" :disabled="loading" @click="load">
          {{ t("common.refresh") }}
        </button>
        <span v-if="loading" class="muted">{{ t("common.loading") }}</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t("buyerStats.buyer") }}</th>
              <th>{{ t("buyerStats.apiKey") }}</th>
              <th>
                <button type="button" class="th-sort" :title="t('buyerStats.sortHint')" @click="toggleSort('leadsCount')">
                  {{ t("buyerStats.leads") }}
                  <span v-if="sortKey === 'leadsCount'" class="sort-ind">{{
                    sortDir === "desc" ? "↓" : "↑"
                  }}</span>
                </button>
              </th>
              <th>
                <button type="button" class="th-sort" :title="t('buyerStats.sortHint')" @click="toggleSort('depCount')">
                  {{ t("buyerStats.deps") }}
                  <span v-if="sortKey === 'depCount'" class="sort-ind">{{
                    sortDir === "desc" ? "↓" : "↑"
                  }}</span>
                </button>
              </th>
              <th>
                <button type="button" class="th-sort" :title="t('buyerStats.sortHint')" @click="toggleSort('fbPixels')">
                  {{ t("buyerStats.fbPixels") }}
                  <span v-if="sortKey === 'fbPixels'" class="sort-ind">{{
                    sortDir === "desc" ? "↓" : "↑"
                  }}</span>
                </button>
              </th>
              <th>
                <button type="button" class="th-sort" :title="t('buyerStats.sortHint')" @click="toggleSort('fbLogs')">
                  {{ t("buyerStats.fbLogs") }}
                  <span v-if="sortKey === 'fbLogs'" class="sort-ind">{{
                    sortDir === "desc" ? "↓" : "↑"
                  }}</span>
                </button>
              </th>
              <th>
                <button
                  type="button"
                  class="th-sort"
                  :title="t('buyerStats.sortHint')"
                  @click="toggleSort('googleStreams')"
                >
                  {{ t("buyerStats.gaStreams") }}
                  <span v-if="sortKey === 'googleStreams'" class="sort-ind">{{
                    sortDir === "desc" ? "↓" : "↑"
                  }}</span>
                </button>
              </th>
              <th>
                <button
                  type="button"
                  class="th-sort"
                  :title="t('buyerStats.sortHint')"
                  @click="toggleSort('googleMpLogs')"
                >
                  {{ t("buyerStats.gaLogs") }}
                  <span v-if="sortKey === 'googleMpLogs'" class="sort-ind">{{
                    sortDir === "desc" ? "↓" : "↑"
                  }}</span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, idx) in sortedRows" :key="r.userId ?? 'orphan-' + idx">
              <td>
                <template v-if="r.userId != null">
                  <span class="mono">{{ r.email }}</span>
                  <div v-if="r.name" class="muted tiny">{{ r.name }}</div>
                </template>
                <span v-else class="muted">{{ r.name || "—" }}</span>
              </td>
              <td class="mono tiny">
                <template v-if="r.leadsApiKey">
                  <code class="key-snippet">{{ maskKey(r.leadsApiKey) }}</code>
                  <button type="button" class="btn tiny" @click="copyKey(r.leadsApiKey)">
                    {{ t("users.copyKey") }}
                  </button>
                </template>
                <span v-else>—</span>
              </td>
              <td :class="['num-cell', leadMedalClass(r)]">
                <span v-if="leadMedalRank(r)" class="medal-ico" :title="medalTitle(leadMedalRank(r))">{{
                  medalEmoji(leadMedalRank(r))
                }}</span>
                <router-link class="link" :to="leadsQuery(r)">{{ r.leadsCount }}</router-link>
              </td>
              <td :class="['num-cell', depMedalClass(r)]">
                <span v-if="depMedalRank(r)" class="medal-ico" :title="medalTitle(depMedalRank(r))">{{
                  medalEmoji(depMedalRank(r))
                }}</span>
                <span>{{ r.depCount ?? 0 }}</span>
              </td>
              <td>
                <router-link class="link" :to="fbQuery(r)">{{ r.fbPixels }}</router-link>
              </td>
              <td>
                <router-link class="link" :to="fbLogsQuery(r)">{{ r.fbLogs }}</router-link>
              </td>
              <td>
                <router-link class="link" :to="gaQuery(r)">{{ r.googleStreams }}</router-link>
              </td>
              <td>
                <router-link class="link" :to="gaLogsQuery(r)">{{ r.googleMpLogs }}</router-link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!loading && !rows.length" class="muted">{{ t("buyerStats.empty") }}</p>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue"
import { useI18n } from "vue-i18n"
import api from "../api/http"

const { t } = useI18n()

const rows = ref([])
const loading = ref(true)
const loadError = ref("")

/** Сортування числових колонок: перший клік — спадання, повтор — зростання. */
const sortKey = ref(null)
const sortDir = ref("desc")

function toggleSort(key) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === "desc" ? "asc" : "desc"
  } else {
    sortKey.value = key
    sortDir.value = "desc"
  }
}

function numVal(r, k) {
  const v = r[k]
  return typeof v === "number" && !Number.isNaN(v) ? v : 0
}

function rowTieId(r) {
  return r.userId ?? -1
}

const sortedRows = computed(() => {
  const list = [...rows.value]
  const k = sortKey.value
  if (!k) return list
  list.sort((a, b) => {
    const va = numVal(a, k)
    const vb = numVal(b, k)
    if (va !== vb) {
      return sortDir.value === "desc" ? vb - va : va - vb
    }
    return rowTieId(a) - rowTieId(b)
  })
  return list
})

const buyersOnly = computed(() => rows.value.filter((r) => r.userId != null))

const leadRankByUser = computed(() => {
  const sorted = [...buyersOnly.value].sort((a, b) => b.leadsCount - a.leadsCount)
  const m = new Map()
  sorted.slice(0, 3).forEach((r, i) => m.set(r.userId, i + 1))
  return m
})

const depRankByUser = computed(() => {
  const sorted = [...buyersOnly.value].sort((a, b) => (b.depCount ?? 0) - (a.depCount ?? 0))
  const m = new Map()
  sorted.slice(0, 3).forEach((r, i) => m.set(r.userId, i + 1))
  return m
})

function leadMedalRank(r) {
  if (r.userId == null) return 0
  return leadRankByUser.value.get(r.userId) ?? 0
}

function depMedalRank(r) {
  if (r.userId == null) return 0
  return depRankByUser.value.get(r.userId) ?? 0
}

function leadMedalClass(r) {
  const n = leadMedalRank(r)
  if (n === 1) return "medal-gold"
  if (n === 2) return "medal-silver"
  if (n === 3) return "medal-bronze"
  return ""
}

function depMedalClass(r) {
  const n = depMedalRank(r)
  if (n === 1) return "medal-gold"
  if (n === 2) return "medal-silver"
  if (n === 3) return "medal-bronze"
  return ""
}

function medalEmoji(rank) {
  if (rank === 1) return "🥇"
  if (rank === 2) return "🥈"
  if (rank === 3) return "🥉"
  return ""
}

function medalTitle(rank) {
  if (rank === 1) return t("buyerStats.medalGold")
  if (rank === 2) return t("buyerStats.medalSilver")
  if (rank === 3) return t("buyerStats.medalBronze")
  return ""
}

function leadsQuery(r) {
  if (r.userId == null) return { name: "leads", query: { unassigned: "1" } }
  return { name: "leads", query: { ownerId: String(r.userId) } }
}

function fbQuery(r) {
  if (r.userId == null) return { name: "facebook", query: { unassigned: "1" } }
  return { name: "facebook", query: { ownerId: String(r.userId) } }
}

function fbLogsQuery(r) {
  return fbQuery(r)
}

function gaQuery(r) {
  if (r.userId == null) return { name: "google", query: { unassigned: "1" } }
  return { name: "google", query: { ownerId: String(r.userId) } }
}

function gaLogsQuery(r) {
  return gaQuery(r)
}

function maskKey(k) {
  if (!k || k.length < 12) return "••••"
  return `${k.slice(0, 6)}…${k.slice(-4)}`
}

async function copyKey(k) {
  try {
    await navigator.clipboard.writeText(k)
  } catch {
    loadError.value = t("buyerStats.copyErr")
    setTimeout(() => {
      loadError.value = ""
    }, 4000)
  }
}

async function load() {
  loadError.value = ""
  loading.value = true
  try {
    const { data } = await api.get("/stats/buyers")
    rows.value = Array.isArray(data) ? data : []
  } catch (e) {
    loadError.value = e.response?.data?.message || e.message || t("buyerStats.loadErr")
  } finally {
    loading.value = false
  }
}

onMounted(load)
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
  vertical-align: top;
  color: var(--ams-text);
}
.table th {
  color: var(--ams-muted);
  font-weight: 500;
  vertical-align: bottom;
}
.th-sort {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  max-width: 100%;
  border: none;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
  color: inherit;
  text-align: left;
  line-height: 1.25;
}
.th-sort:hover {
  color: var(--ams-accent);
}
.sort-ind {
  font-size: 0.72rem;
  opacity: 0.9;
}
.num-cell {
  font-weight: 600;
  white-space: nowrap;
}
.num-cell.medal-gold {
  background: linear-gradient(
    90deg,
    color-mix(in srgb, #d4af37 42%, var(--ams-panel)),
    var(--ams-panel) 88%
  );
  box-shadow: inset 3px 0 0 #d4af37;
}
.num-cell.medal-silver {
  background: linear-gradient(
    90deg,
    color-mix(in srgb, #b8c0c8 38%, var(--ams-panel)),
    var(--ams-panel) 88%
  );
  box-shadow: inset 3px 0 0 #a8b0b8;
}
.num-cell.medal-bronze {
  background: linear-gradient(
    90deg,
    color-mix(in srgb, #cd7f32 36%, var(--ams-panel)),
    var(--ams-panel) 88%
  );
  box-shadow: inset 3px 0 0 #b87333;
}
.medal-ico {
  margin-right: 0.35rem;
  font-size: 0.95rem;
  vertical-align: middle;
}
.mono {
  font-family: ui-monospace, monospace;
}
.tiny {
  font-size: 0.78rem;
}
.key-snippet {
  display: inline-block;
  margin-right: 0.35rem;
  color: var(--ams-muted);
}
.muted {
  color: var(--ams-muted);
}
.link {
  color: var(--ams-accent);
  text-decoration: none;
}
.link:hover {
  text-decoration: underline;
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
  opacity: 0.55;
  cursor: not-allowed;
}
.btn.primary {
  background: var(--ams-accent);
  color: #fff;
}
.btn.tiny {
  padding: 0.2rem 0.45rem;
  font-size: 0.72rem;
  background: color-mix(in srgb, var(--ams-text) 12%, transparent);
  color: var(--ams-text);
}
</style>
