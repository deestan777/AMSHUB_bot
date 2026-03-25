import { createRouter, createWebHashHistory } from "vue-router"
import { unref } from "vue"
import { useAuthStore } from "../stores/auth"
import ProfileView from "../views/ProfileView.vue"

const LoginView = () => import("../views/LoginView.vue")
const DashboardView = () => import("../views/DashboardView.vue")
const LeadsView = () => import("../views/LeadsView.vue")
const FacebookAdminView = () => import("../views/FacebookAdminView.vue")
const GoogleAdminView = () => import("../views/GoogleAdminView.vue")
const UsersView = () => import("../views/UsersView.vue")
const BuyerStatsView = () => import("../views/BuyerStatsView.vue")
const UserProfileView = () => import("../views/UserProfileView.vue")

const router = createRouter({
  // Без import.meta.env.BASE_URL: база береться з location (напр. /admin/), менше розбіжностей із сервером і змішаними шляхами.
  history: createWebHashHistory(),
  routes: [
    {
      path: "/",
      name: "dashboard",
      component: DashboardView,
      meta: { requiresAuth: true },
    },
    {
      path: "/leads",
      name: "leads",
      component: LeadsView,
      meta: { requiresAuth: true },
    },
    {
      path: "/facebook",
      name: "facebook",
      component: FacebookAdminView,
      meta: { requiresAuth: true },
    },
    {
      path: "/google",
      name: "google",
      component: GoogleAdminView,
      meta: { requiresAuth: true },
    },
    {
      path: "/users",
      name: "users",
      component: UsersView,
      meta: { requiresAuth: true },
    },
    {
      path: "/stats/buyers",
      name: "buyer-stats",
      component: BuyerStatsView,
      meta: { requiresAuth: true, adminOnly: true },
    },
    {
      path: "/profile",
      name: "profile",
      component: ProfileView,
      meta: { requiresAuth: true },
    },
    {
      path: "/profiles/:id",
      name: "user-profile",
      component: UserProfileView,
      meta: { requiresAuth: true },
    },
    { path: "/login", name: "login", component: LoginView },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  const token = unref(auth.accessToken)
  const hasSession = typeof token === "string" && token.length > 0
  const needsAuth = to.matched.some((r) => r.meta.requiresAuth)
  if (needsAuth && !hasSession) {
    return { name: "login", query: { redirect: to.fullPath } }
  }
  if (to.name === "login" && hasSession) {
    return { name: "dashboard" }
  }
  if (to.matched.some((r) => r.meta.adminOnly) && hasSession && !auth.isAdmin) {
    return { name: "dashboard" }
  }
  if (to.name === "users" && hasSession && !auth.isAdmin) {
    return { name: "dashboard" }
  }
  if (hasSession && !auth.isAdmin) {
    if (to.name === "facebook" && !auth.buyerFbEnabled) {
      return { name: "dashboard" }
    }
    if (to.name === "google" && !auth.buyerGoogleEnabled) {
      return { name: "dashboard" }
    }
  }
  return true
})

export default router
