import { api } from "./api.js";

const unwrap = (result) => result.data;
export const storeService = {
  products: (params = "") => api.get(`/products${params ? `?${params}` : ""}`).then(unwrap),
  product: (slug) => api.get(`/products/${encodeURIComponent(slug)}`).then(unwrap),
  categories: () => api.get("/categories").then(unwrap),
  brands: () => api.get("/brands").then(unwrap),
  banners: () => api.get("/banners").then(unwrap),
};

export const adminService = {
  products: (params = "") => api.get(`/products?${params}`, true),
  createProduct: (data) => api.post("/products", data, true),
  updateProduct: (id, data) => api.put(`/products/${id}`, data, true),
  archiveProduct: (id) => api.patch(`/products/${id}/status`, { status: "archived" }, true),
  setProductStatus: (id, status) => api.patch(`/products/${id}/status`, { status }, true),
  deleteProduct: (id) => api.delete(`/products/${id}`, true),
  categories: () => api.get("/categories", true),
  createCategory: (data) => api.post("/categories", data, true),
  updateCategory: (id, data) => api.put(`/categories/${id}`, data, true),
  deactivateCategory: (id) => api.delete(`/categories/${id}`, true),
  brands: () => api.get("/brands", true),
  createBrand: (data) => api.post("/brands", data, true),
  updateBrand: (id, data) => api.put(`/brands/${id}`, data, true),
  deactivateBrand: (id) => api.delete(`/brands/${id}`, true),
  inventorySummary: () => api.get("/inventory/summary", true),
  inventoryLogs: () => api.get("/inventory/logs?limit=30", true),
  adjustInventory: (data) => api.post("/inventory/adjust", data, true),
  dashboard: () => api.get("/dashboard/overview", true),
  analytics: () => api.get("/dashboard/catalog-analytics", true),
  banners: () => api.get("/banners/admin?limit=100", true),
  createBanner: (data) => api.post("/banners", data, true),
  updateBanner: (id, data) => api.put(`/banners/${id}`, data, true),
  toggleBanner: (id) => api.patch(`/banners/${id}/toggle-status`, {}, true),
  deleteBanner: (id) => api.delete(`/banners/${id}`, true),
  profile: () => api.get("/admin/profile", true),
  updateProfile: (data) => api.patch("/admin/profile", data, true),
  changePassword: (data) => api.patch("/admin/change-password", data, true),
  settings: () => api.get("/admin/store", true),
  updateSettings: (data) => api.patch("/admin/store", data, true),
  uploadImages: (productId, files, imageColors = []) => {
    const body = new FormData();
    files.forEach((file) => body.append("images", file));
    body.append("imageColors", JSON.stringify(imageColors));
    return api.post(`/products/${productId}/images`, body, true);
  },
  uploadAssetImage: (file) => {
    const body = new FormData();
    body.append("image", file);
    return api.post("/uploads/image", body, true);
  },
  deleteImage: (productId, publicId) => api.delete(`/products/${productId}/images`, true, { publicId }),
};
