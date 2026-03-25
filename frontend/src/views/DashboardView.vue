<template>
  <div class="dash ams-fade-in">
    <h2 class="title">{{ t("dashboard.title") }}</h2>
    <p class="lead">{{ t("dashboard.lead") }}</p>

    <section v-if="loadError" class="banner error">{{ loadError }}</section>

    <div class="cards">
      <router-link v-if="auth.isAdmin" class="card ams-card-hover" to="/leads">
        <span class="card-label">{{ t("nav.leads") }}</span>
        <span class="card-value">{{ leadsTotal ?? "—" }}</span>
        <span class="card-hint">{{ t("dashboard.leadsAll") }}</span>
      </router-link>
      <router-link v-else class="card ams-card-hover" to="/leads">
        <span class="card-label">{{ t("dashboard.leadsMine") }}</span>
        <span class="card-value">{{ leadsTotal ?? "—" }}</span>
        <span class="card-hint">{{ t("dashboard.leadsMineHint") }}</span>
      </router-link>
      <router-link v-if="auth.isAdmin" class="card ams-card-hover" to="/stats/buyers">
        <span class="card-label">{{ t("nav.statsBuyers") }}</span>
        <span class="card-value">→</span>
        <span class="card-hint">{{ t("dashboard.statsBuyersHint") }}</span>
      </router-link>
      <router-link v-if="auth.isAdmin" class="card ams-card-hover" to="/users">
        <span class="card-label">{{ t("nav.users") }}</span>
        <span class="card-value">{{ usersCount ?? "—" }}</span>
        <span class="card-hint">{{ t("dashboard.usersHint") }}</span>
      </router-link>
      <router-link v-if="auth.buyerFbEnabled" class="card ams-card-hover" to="/facebook">
        <span class="card-label">{{ t("nav.facebook") }}</span>
        <span class="card-value">{{ pixelsCount ?? "—" }}</span>
        <span class="card-hint">{{ t("dashboard.facebookHint") }}</span>
      </router-link>
      <router-link v-if="auth.buyerGoogleEnabled" class="card ams-card-hover" to="/google">
        <span class="card-label">{{ t("dashboard.google") }}</span>
        <span class="card-value">{{ streamsCount ?? "—" }}</span>
        <span class="card-hint">{{ t("dashboard.googleHint") }}</span>
      </router-link>
    </div>

    <h3 class="section-title">{{ t("dashboard.liveChat") }}</h3>
    <DashboardChat />

    <WorldLeadsMap />

    <p class="muted foot">{{ t("dashboard.foot") }}</p>
  </div>
</template>

<script setup>
import { computed } from "vue"
import DashboardChat from "../components/DashboardChat.vue"
import WorldLeadsMap from "../components/WorldLeadsMap.vue"
import { useQuery } from "@tanstack/vue-query"
import { useI18n } from "vue-i18n"
import api from "../api/http"
import { useAuthStore } from "../stores/auth"

const { t } = useI18n()
const auth = useAuthStore()

const pixelsQ = useQuery({
  queryKey: ["fb-pixels"],
  queryFn: async () => (await api.get("/api/fb/pixels")).data,
  enabled: computed(() => auth.buyerFbEnabled),
})
const streamsQ = useQuery({
  queryKey: ["google-streams"],
  queryFn: async () => (await api.get("/api/google/streams")).data,
  enabled: computed(() => auth.buyerGoogleEnabled),
})
const leadsQ = useQuery({
  queryKey: ["leads", "dash-count", { page: 1, limit: 1 }],
  queryFn: async () => (await api.get("/leads", { params: { page: 1, limit: 1 } })).data,
})
const usersQ = useQuery({
  queryKey: ["users"],
  queryFn: async () => (await api.get("/users")).data,
  enabled: computed(() => auth.isAdmin),
})

const pixelsCount = computed(() =>
  Array.isArray(pixelsQ.data.value) ? pixelsQ.data.value.length : null,
)
const streamsCount = computed(() =>
  Array.isArray(streamsQ.data.value) ? streamsQ.data.value.length : null,
)
const leadsTotal = computed(() => leadsQ.data.value?.total ?? null)
const usersCount = computed(() =>
  Array.isArray(usersQ.data.value) ? usersQ.data.value.length : null,
)

const loadError = computed(() => {
  const errs = [pixelsQ.error.value, streamsQ.error.value, leadsQ.error.value]
  if (auth.isAdmin) errs.push(usersQ.error.value)
  const e = errs.find(Boolean)
  return e ? e.response?.data?.message || e.message || String(e) : ""
})
</script>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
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
  font-size: 0.95rem;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
  gap: 1rem;
}
.card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 1.1rem 1.2rem;
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: var(--ams-radius);
  text-decoration: none;
  color: inherit;
}
.card-label {
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.card-value {
  font-size: 1.65rem;
  font-weight: 600;
  color: var(--ams-accent);
}
.card-hint {
  font-size: 0.78rem;
  color: var(--ams-muted);
}
.section-title {
  margin: 1.5rem 0 0.35rem;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--ams-text);
}
.muted.foot {
  margin: 0;
  font-size: 0.88rem;
  color: var(--ams-muted);
}
.banner.error {
  background: rgba(244, 33, 46, 0.12);
  border: 1px solid rgba(244, 33, 46, 0.35);
  color: #f4212e;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
}
</style>
