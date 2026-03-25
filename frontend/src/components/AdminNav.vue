<template>
  <div class="nav-wrap">
    <button
      type="button"
      class="nav-toggle ams-btn-anim"
      aria-expanded="false"
      @click="open = !open"
    >
      ☰ {{ t("nav.menu") }}
    </button>
    <nav
      class="admin-nav"
      :class="{ 'is-open': open }"
      :aria-label="t('nav.menu')"
      @click.capture="onNavClick"
    >
      <router-link class="nav-link ams-btn-anim" to="/" exact-active-class="active">{{
        t("nav.overview")
      }}</router-link>
      <router-link class="nav-link ams-btn-anim" to="/leads" active-class="active">{{
        t("nav.leads")
      }}</router-link>
      <router-link
        v-if="auth.isAdmin"
        class="nav-link ams-btn-anim"
        to="/stats/buyers"
        active-class="active"
        >{{ t("nav.statsBuyers") }}</router-link
      >
      <router-link
        v-if="auth.isAdmin"
        class="nav-link ams-btn-anim"
        to="/users"
        active-class="active"
        >{{ t("nav.users") }}</router-link
      >
      <router-link
        v-if="auth.buyerFbEnabled"
        class="nav-link ams-btn-anim"
        to="/facebook"
        active-class="active"
        >{{ t("nav.facebook") }}</router-link
      >
      <router-link
        v-if="auth.buyerGoogleEnabled"
        class="nav-link ams-btn-anim"
        to="/google"
        active-class="active"
        >{{ t("nav.google") }}</router-link
      >
      <router-link class="nav-link ams-btn-anim" to="/profile" active-class="active">{{
        t("nav.profile")
      }}</router-link>
    </nav>
  </div>
</template>

<script setup>
import { ref } from "vue"
import { useI18n } from "vue-i18n"
import { useAuthStore } from "../stores/auth"

const { t } = useI18n()
const auth = useAuthStore()
const open = ref(false)

function onNavClick(e) {
  if (e.target.closest("a")) {
    open.value = false
  }
}
</script>

<style scoped>
.nav-wrap {
  position: relative;
  background: color-mix(in srgb, var(--ams-panel) 92%, var(--ams-bg));
}
.nav-toggle {
  display: none;
  width: 100%;
  text-align: left;
  padding: 0.65rem 1rem;
  border: none;
  background: transparent;
  color: var(--ams-text);
  font-size: 0.95rem;
  cursor: pointer;
  border-bottom: 1px solid var(--ams-border);
}
.admin-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.75rem;
  padding: 0.65rem 1.5rem;
  max-width: 1200px;
  margin: 0 auto;
  box-sizing: border-box;
}
.nav-link {
  color: var(--ams-muted);
  text-decoration: none;
  font-size: 0.9rem;
  padding: 0.35rem 0.65rem;
  border-radius: 6px;
  transition:
    color var(--ams-transition),
    background var(--ams-transition),
    transform 0.15s ease;
}
.nav-link:hover {
  color: var(--ams-text);
  background: color-mix(in srgb, var(--ams-text) 8%, transparent);
}
.nav-link.active {
  color: var(--ams-accent);
  background: color-mix(in srgb, var(--ams-accent) 14%, transparent);
}
@media (max-width: 720px) {
  .nav-toggle {
    display: block;
  }
  .admin-nav {
    display: none;
    flex-direction: column;
    padding: 0.5rem 1rem 1rem;
  }
  .admin-nav.is-open {
    display: flex;
  }
}
</style>
