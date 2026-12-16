import { api, setAccessToken, clearAccessToken } from "./api.js";

let restorePromise = null;

export const authService = {
  async login(username, password) {
    const result = await api.post("/auth/login", { username, password });
    setAccessToken(result.accessToken);
    return result.admin;
  },
  restore() {
    if (!restorePromise) {
      restorePromise = (async () => {
        try {
          const result = await api.post("/auth/refresh", {});
          setAccessToken(result.accessToken);
          const profile = await api.get("/auth/me", true);
          return profile.admin;
        } catch (error) {
          clearAccessToken();
          throw error;
        } finally {
          restorePromise = null;
        }
      })();
    }
    return restorePromise;
  },
  async logout() {
    try { await api.post("/auth/logout", {}, true); } finally { clearAccessToken(); }
  },
};
