// Main SPA controller, routing, and global state orchestration

import { apiRequest, getToken, setToken } from "./api.js";
import { showToast } from "./components.js";
import { applyTheme, cycleThemePref, getStoredLang, getThemePref, setStoredLang } from "./i18n.js";
import { renderAlertsPage } from "./pages/alerts.js";
import { renderAuthPage } from "./pages/auth.js";
import { renderDashboardPage } from "./pages/dashboard.js";
import { renderFarmsPage, renderZoneDetailPage } from "./pages/farms.js";
import { renderGuidancePage } from "./pages/guidance.js";
import { renderHistoryPage } from "./pages/history.js";
import { renderLandingPage } from "./pages/landing.js";
import { renderMoisturePage } from "./pages/moisture.js";
import { renderSettingsPage } from "./pages/settings.js";
import { renderSimulatorPage } from "./pages/simulator.js";
import { renderStressPage } from "./pages/stress.js";

const state = {
  user: null,
  meta: null,
  farms: [],
  alerts: [],
  selectedFarmId: null,
  selectedZoneId: null,
  readingsCache: [],
  historyCache: null,
};

function parseRoute() {
  const hash = (window.location.hash || "").replace(/^#/, "");
  if (!hash) {
    return { name: state.user ? "dashboard" : "landing", param: null };
  }
  const [name, param] = hash.split("/");
  return { name, param: param ? Number(param) || param : null };
}

export function navigate(routeName, param = null) {
  const target = param ? `#${routeName}/${param}` : `#${routeName}`;
  if (window.location.hash !== target) {
    window.location.hash = target;
  } else {
    renderRoute();
  }
}

export function selectFarm(farmId) {
  state.selectedFarmId = Number(farmId);
  localStorage.setItem("agripulse_selected_farm", String(farmId));
  renderRoute();
}

export function getSelectedFarm() {
  if (!state.farms || state.farms.length === 0) return null;
  return state.farms.find((f) => f.id === state.selectedFarmId) || state.farms[0];
}

export async function refreshData() {
  if (!state.user) return;
  const [farmsRes, alertsRes] = await Promise.all([
    apiRequest("/api/farms"),
    apiRequest("/api/alerts"),
  ]);
  state.farms = farmsRes.farms || [];
  state.alerts = alertsRes.alerts || [];

  const savedFarm = Number(localStorage.getItem("agripulse_selected_farm"));
  const prefFarm = state.user.preferred_farm_id;
  if (state.farms.some((f) => f.id === state.selectedFarmId)) {
    // keep current
  } else if (state.farms.some((f) => f.id === savedFarm)) {
    state.selectedFarmId = savedFarm;
  } else if (state.farms.some((f) => f.id === prefFarm)) {
    state.selectedFarmId = prefFarm;
  } else if (state.farms.length > 0) {
    state.selectedFarmId = state.farms[0].id;
  } else {
    state.selectedFarmId = null;
  }

  if (state.selectedFarmId) {
    const [readingsRes, historyRes] = await Promise.all([
      apiRequest(`/api/readings?farm_id=${state.selectedFarmId}`),
      apiRequest(`/api/history?farm_id=${state.selectedFarmId}`),
    ]);
    state.readingsCache = readingsRes.readings || [];
    state.historyCache = historyRes;
  } else {
    state.readingsCache = [];
    state.historyCache = null;
  }
}

export async function handleAuthSuccess(token, user, targetRoute = "dashboard") {
  setToken(token);
  state.user = user;
  await refreshData();
  navigate(targetRoute);
}

export async function handleLogout() {
  try {
    await apiRequest("/api/auth/logout", { method: "POST" });
  } catch {
    // ignore logout error
  }
  setToken("");
  state.user = null;
  state.farms = [];
  state.alerts = [];
  state.selectedFarmId = null;
  showToast("Signed out safely.");
  navigate("landing");
}

const handlers = {
  navigate,
  selectFarm,
  refresh: async () => {
    await refreshData();
    await renderRoute();
  },
  logout: handleLogout,
  onAuthSuccess: handleAuthSuccess,
  updateUser: (u) => {
    state.user = u;
  },
  toggleTheme: () => {
    cycleThemePref();
    renderRoute();
  },
  setLanguage: async (lang) => {
    setStoredLang(lang);
    if (state.user) {
      state.user.language = lang;
      try {
        const res = await apiRequest("/api/settings", { method: "PUT", body: { name: state.user.name, language: lang } });
        state.user = res.user;
      } catch {
        // fallback cleanly using local state
      }
    }
    await renderRoute();
  },
};

async function renderRoute() {
  const { name, param } = parseRoute();

  if (name === "landing") {
    renderLandingPage(state, handlers);
    return;
  }

  if (name === "simulator") {
    await renderSimulatorPage(state, handlers);
    return;
  }

  if (name === "auth") {
    if (state.user) {
      navigate("dashboard");
      return;
    }
    renderAuthPage(state, handlers, typeof param === "string" ? param : "login");
    return;
  }

  // Protected routes
  if (!state.user) {
    renderAuthPage(state, handlers, "login");
    return;
  }

  try {
    if (name === "dashboard") {
      await renderDashboardPage(state, handlers);
    } else if (name === "farms") {
      await renderFarmsPage(state, handlers);
    } else if (name === "zone" && param) {
      await renderZoneDetailPage(state, handlers, Number(param));
    } else if (name === "moisture") {
      await renderMoisturePage(state, handlers);
    } else if (name === "stress") {
      await renderStressPage(state, handlers);
    } else if (name === "guidance") {
      await renderGuidancePage(state, handlers);
    } else if (name === "alerts") {
      await renderAlertsPage(state, handlers);
    } else if (name === "history") {
      await renderHistoryPage(state, handlers);
    } else if (name === "settings") {
      await renderSettingsPage(state, handlers);
    } else {
      await renderDashboardPage(state, handlers);
    }
  } catch (err) {
    showToast(err.message || "Unable to load view.", "error");
  }
}

async function bootstrap() {
  applyTheme(getThemePref());
  setStoredLang(getStoredLang());
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (getThemePref() === "system") {
        applyTheme("system");
        renderRoute();
      }
    });
  }
  try {
    state.meta = await apiRequest("/api/meta");
    const token = getToken();
    if (token) {
      try {
        const me = await apiRequest("/api/auth/me");
        state.user = me.user;
        if (state.user?.language) setStoredLang(state.user.language);
        await refreshData();
      } catch {
        setToken("");
        state.user = null;
      }
    }
  } catch (err) {
    showToast("Failed to connect to AgriPulse backend.", "error");
  }

  window.addEventListener("hashchange", renderRoute);
  await renderRoute();
}

bootstrap();
