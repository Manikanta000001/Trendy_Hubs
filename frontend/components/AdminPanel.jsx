import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useContext,
  createContext,
} from "react";
import { authService } from "../src/services/authService.js";
import { adminService } from "../src/services/storeService.js";

/* ============================================================================
   1. CENTRAL CONFIGURATION, UTILITIES & HELPERS
   ============================================================================ */

const STORAGE_KEYS = {
  products: "trendy_hubs_admin_products_v1",
  orders: "trendy_hubs_admin_orders_v1",
  customers: "trendy_hubs_admin_customers_v1",
  categories: "trendy_hubs_admin_categories_v1",
  brands: "trendy_hubs_admin_brands_v1",
  discounts: "trendy_hubs_admin_discounts_v1",
  homepage: "trendy_hubs_admin_homepage_v1",
  reviews: "trendy_hubs_admin_reviews_v1",
  notifications: "trendy_hubs_admin_notifications_v1",
  settings: "trendy_hubs_admin_settings_v1",
  inventoryLog: "trendy_hubs_admin_inv_log_v1",
  session: "trendy_hubs_admin_session_v1",
  onboarding: "trendy_hubs_admin_onboarding_v1",
};

const formatINR = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const formatDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const downloadCSV = (filename, rows) => {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.join(","),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const val = String(r[h] ?? "").replace(/"/g, '""');
          return `"${val}"`;
        })
        .join(",")
    ),
  ].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const downloadXlsx = async (filename, rows) => {
  if (!rows?.length) return;
  const XLSX = await import("xlsx");
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Products");
  const contents = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const blob = new Blob([contents], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

/* ============================================================================
   2. ROLE-BASED ACCESS CONTROL (RBAC) MATRIX
   ============================================================================ */

const ROLES = {
  "Super Admin": {
    label: "Super Admin",
    desc: "Full access to products, inventory, storefront content and settings.",
    permissions: ["products:view", "products:write", "products:delete", "categories:manage", "inventory:manage", "homepage:manage", "analytics:view", "settings:manage"],
  },
  Admin: {
    label: "Admin",
    desc: "Manage the product catalog, inventory and storefront content.",
    permissions: ["products:view", "products:write", "products:delete", "categories:manage", "inventory:manage", "homepage:manage", "analytics:view"],
  },
  Editor: {
    label: "Editor",
    desc: "Edit products, categories and homepage content.",
    permissions: ["products:view", "products:write", "categories:manage", "homepage:manage"],
  },
};

/* ============================================================================
   3. SEED DATA (Shared Schema with Customer-Facing Trendy Hubs Website)
   ============================================================================ */

const INITIAL_SETTINGS = {
  storeName: "Trendy Hubs",
  logoText: "TRENDY HUBS",
  contactEmail: "",
  phone: "",
  address: "",
  whatsappNumber: "",
  whatsappAutoConfirm: false,
  whatsappGreeting: "",
  currency: "INR",
  currencySymbol: "₹",
  taxRate: 0,
  taxInclusive: true,
  freeShippingThreshold: 2499,
  flatShippingRate: 149,
  codEnabled: false,
  allowCancellationWindowHours: 2,
  lowStockDefaultThreshold: 5,
  maintenanceMode: false,
};

const readStore = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeStore = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage quota
  }
};

const apiService = {
  baseUrl: "/api/v1",
  loadAll: () => ({
    products: [], orders: [], customers: [], categories: [], brands: [], discounts: [],
    homepage: { hero: { eyebrow: "", title: "", subtitle: "", ctaLabel: "", ctaLink: "/products", image: "" }, campaigns: [] }, reviews: [], notifications: [], settings: INITIAL_SETTINGS, inventoryLog: [],
  }),
};

const mapAdminProduct = (p) => ({
  ...p, id: p._id || p.id, brandId: p.brand?._id || p.brand || "", brand: p.brand?.name || "",
  categoryId: p.category?._id || p.category || "", category: p.category?.name || "",
  imageRecords: p.images || [], images: (p.images || []).map((image) => typeof image === "string" ? image : image.url).filter(Boolean),
  status: p.status === "active" ? "published" : p.status,
  variants: p.variants || [], sizes: [...new Set((p.variants || []).map((v) => v.size))],
  colors: [...new Set((p.variants || []).map((v) => v.color).filter((color) => color && color.toLowerCase() !== "default"))],
  sku: p.variants?.[0]?.sku || "", stock: (p.variants || []).reduce((sum, v) => sum + Number(v.stock || 0), 0),
  salePrice: p.price, price: p.compareAtPrice || p.price,
  lowStockThreshold: p.variants?.[0]?.lowStockThreshold ?? 5,
});

const mapCatalogEntry = (item) => ({
  ...item, id: item._id || item.id, active: item.isActive !== false,
  image: item.image?.url || item.logo?.url || "",
  imageAsset: item.image || item.logo || { url: "", publicId: "", alt: "" },
  logo: item.logo?.url || "",
  description: item.description || "", subcategories: item.subcategories || [],
});

function ImageUploadField({ label, value, onChange, compact = false }) {
  const fileInput = useRef(null);
  const urlInput = useRef(null);
  const currentImage = typeof value === "string" ? { url: value } : value || {};
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file) => {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowed.includes(file.type)) {
      setError("Choose a JPG, PNG, WEBP, or AVIF image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Images must be 5 MB or smaller.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const result = await adminService.uploadAssetImage(file);
      onChange(result.data);
      if (urlInput.current) urlInput.current.value = result.data.url;
    } catch (uploadError) {
      setError(uploadError.message || "Image upload failed.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const applyUrl = () => {
    const url = urlInput.current?.value.trim() || "";
    if (!url) {
      onChange({ url: "", publicId: "", alt: "" });
      setError("");
      return;
    }
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Invalid protocol");
      onChange({ url, publicId: "", alt: "" });
      setError("");
    } catch {
      setError("Enter a valid image URL beginning with https:// or http://.");
    }
  };

  return (
    <div className="space-y-2">
      {label && <label className="block text-[10px] font-bold uppercase tracking-wider">{label}</label>}
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(event) => upload(event.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); upload(event.dataTransfer.files?.[0]); }}
        className={`group w-full flex items-center gap-3 border border-dashed rounded-xl text-left hover:border-[#0D0D0D]/50 hover:bg-[#F7F5F0]/70 transition-all duration-200 ${compact ? "p-2" : "p-3"} ${dragging ? "border-[#0D0D0D] bg-[#F7F5F0] scale-[1.01]" : "border-[#0D0D0D]/25"}`}
      >
        {currentImage.url ? (
          <img src={currentImage.url} alt={currentImage.alt || "Selected image preview"} className={`${compact ? "w-12 h-12" : "w-16 h-16"} rounded-lg object-cover bg-[#EAE6DF] shrink-0`} />
        ) : (
          <span className={`${compact ? "w-12 h-12" : "w-16 h-16"} rounded-lg bg-[#F7F5F0] flex items-center justify-center shrink-0`}><Icons.Upload className="w-5 h-5 text-[#63615C]" /></span>
        )}
        <span className="min-w-0">
          <span className="block text-xs font-bold">{uploading ? "Uploading image…" : dragging ? "Drop image to upload" : currentImage.url ? "Replace image" : "Drop an image here or browse"}</span>
          <span className="block text-[10px] text-[#63615C] mt-1">JPG, PNG, WEBP, or AVIF · up to 5 MB</span>
        </span>
        {uploading && <span className="ml-auto w-4 h-4 rounded-full border-2 border-[#0D0D0D]/20 border-t-[#0D0D0D] animate-spin" />}
      </button>
      <div className="flex gap-2">
        <input
          ref={urlInput}
          type="url"
          defaultValue={currentImage.url || ""}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); applyUrl(); } }}
          placeholder="Or paste an image URL (https://?)"
          className="min-w-0 flex-1 px-3 py-2 border border-[#0D0D0D]/15 rounded-lg text-xs focus:outline-none focus:border-[#0D0D0D]"
        />
        <button type="button" onClick={applyUrl} className="px-3 py-2 bg-[#F7F5F0] border border-[#0D0D0D]/10 rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-[#EAE6DF] transition-colors">Use URL</button>
      </div>
      {error && <p role="alert" className="text-[10px] text-[#D9381E]">{error}</p>}
    </div>
  );
}

function AdminAvatar({ user, className = "" }) {
  return (
    <div className={`rounded-full bg-[#0D0D0D] text-white font-display font-bold flex items-center justify-center overflow-hidden shrink-0 ${className}`}>
      {user?.profileImage?.url
        ? <img src={user.profileImage.url} alt={user.profileImage.alt || `${user.name || "Admin"} profile`} className="w-full h-full object-cover" />
        : user?.avatar || "AD"}
    </div>
  );
}

/* ============================================================================
   5. CUSTOM MINIMAL INLINE SVG ICONS (Zero Lucide React)
   ============================================================================ */

const Icons = {
  Dashboard: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="3" y="3" width="7.5" height="8.5" rx="1" />
      <rect x="13.5" y="3" width="7.5" height="5.5" rx="1" />
      <rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1" />
      <rect x="3" y="14.5" width="7.5" height="6.5" rx="1" />
    </svg>
  ),
  Orders: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M6 7H18L19.5 20H4.5L6 7Z" strokeLinejoin="round" />
      <path d="M9 7V5.5C9 4.1 10.3 3 12 3C13.7 3 15 4.1 15 5.5V7" strokeLinecap="round" />
    </svg>
  ),
  Products: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 3L20.5 7.5V16.5L12 21L3.5 16.5V7.5L12 3Z" strokeLinejoin="round" />
      <path d="M12 12L20.5 7.5M12 12V21M12 12L3.5 7.5" strokeLinejoin="round" />
    </svg>
  ),
  Categories: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 6H20M4 12H14M4 18H18" strokeLinecap="round" />
    </svg>
  ),
  Brands: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 12L12 4H20V12L12 20L4 12Z" strokeLinejoin="round" />
      <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" />
    </svg>
  ),
  Inventory: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M3 7H21M5 7V19H19V7M9 11H15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Calendar: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3V7M8 3V7M3 10H21" strokeLinecap="round" />
    </svg>
  ),
  Customers: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="9.5" cy="8" r="3.5" />
      <path d="M3 19.5C3 16.2 5.9 14 9.5 14C13.1 14 16 16.2 16 19.5" strokeLinecap="round" />
      <path d="M16.5 6.5C18.2 6.8 19.5 8.1 19.5 9.8C19.5 11.4 18.2 12.7 16.5 13" strokeLinecap="round" />
      <path d="M18 15C20 15.6 21.5 17.2 21.5 19.5" strokeLinecap="round" />
    </svg>
  ),
  Discounts: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M19 5L5 19" strokeLinecap="round" />
      <circle cx="7.5" cy="7.5" r="2.2" />
      <circle cx="16.5" cy="16.5" r="2.2" />
    </svg>
  ),
  Homepage: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 9.5H21M9 9.5V20" />
    </svg>
  ),
  Analytics: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 20V14M10 20V9M16 20V12M22 20V5" strokeLinecap="round" />
    </svg>
  ),
  Reviews: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path
        d="M12 3L14.8 8.7L21 9.6L16.5 14L17.6 20.2L12 17.2L6.4 20.2L7.5 14L3 9.6L9.2 8.7L12 3Z"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Bell: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path
        d="M18 16V10.5C18 7.2 15.3 4.5 12 4.5C8.7 4.5 6 7.2 6 10.5V16L4 18H20L18 16Z"
        strokeLinejoin="round"
      />
      <path d="M10 20.5C10.5 21.3 11.2 21.7 12 21.7C12.8 21.7 13.5 21.3 14 20.5" strokeLinecap="round" />
    </svg>
  ),
  Settings: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="12" r="3" />
      <path
        d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  Search: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.2 16.2" strokeLinecap="round" />
    </svg>
  ),
  Plus: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 5V19M5 12H19" strokeLinecap="round" />
    </svg>
  ),
  Upload: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 16V4M7 9L12 4L17 9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16V19C4 19.6 4.4 20 5 20H19C19.6 20 20 19.6 20 19V16" strokeLinecap="round" />
    </svg>
  ),
  Download: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 4V16M7 11L12 16L17 11" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 17V19C4 19.6 4.4 20 5 20H19C19.6 20 20 19.6 20 19V17" strokeLinecap="round" />
    </svg>
  ),
  Close: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 6L18 18M18 6L6 18" strokeLinecap="round" />
    </svg>
  ),
  Menu: ({ className = "w-5 h-5" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 7H20M4 12H20M4 17H14" strokeLinecap="round" />
    </svg>
  ),
  Check: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 12.5L9.5 17L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Trash: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 7H20M9 7V5H15V7M7 7L8 19H16L17 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Edit: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M14.5 5.5L18.5 9.5L8 20H4V16L14.5 5.5Z" strokeLinejoin="round" />
    </svg>
  ),
  ArrowRight: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M5 12H19M13 6L19 12L13 18" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  ArrowLeft: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M19 12H5M11 6L5 12L11 18" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  WhatsApp: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path
        d="M20 11.5C20 16.2 16.2 20 11.5 20C10 20 8.6 19.6 7.4 18.9L4 20L5.1 16.7C4.4 15.4 4 14 4 12.5C4 7.8 7.8 4 12.5 4C16.8 4 20 7.4 20 11.5Z"
        strokeLinejoin="round"
      />
      <path d="M9.5 9.2C9.8 11.4 12.1 13.7 14.3 14" strokeLinecap="round" />
    </svg>
  ),
  Logout: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M9 21H5C4.4 21 4 20.6 4 20V4C4 3.4 4.4 3 5 3H9" strokeLinecap="round" />
      <path d="M16 17L21 12L16 7M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

/* ============================================================================
   6. ADMIN GLOBAL CONTEXT (State, Auth, RBAC, Toasts, Confirm, Command Palette)
   ============================================================================ */

const AdminContext = createContext(null);

function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminProvider");
  return ctx;
}

function AdminProvider({ children }) {
  const initialData = useMemo(() => apiService.loadAll(), []);

  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [banners, setBanners] = useState([]);

  const [route, setRoute] = useState("/admin");
  const [routeParam, setRouteParam] = useState(null);

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [discounts, setDiscounts] = useState(initialData.discounts);
  const [homepage, setHomepage] = useState(initialData.homepage);
  const [reviews, setReviews] = useState(initialData.reviews);
  const [notifications, setNotifications] = useState(initialData.notifications);
  const [settings, setSettings] = useState({ storeName: "TRENDY HUBS", supportEmail: "", supportPhone: "", currency: "INR", lowStockDefaultThreshold: 5, maintenanceMode: false });
  const [inventoryLog, setInventoryLog] = useState([]);

  const [onboardingDismissed, setOnboardingDismissed] = useState(() =>
    readStore(STORAGE_KEYS.onboarding, false)
  );

  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [gsapReady, setGsapReady] = useState(() => Boolean(window.gsap));

  useEffect(() => writeStore(STORAGE_KEYS.onboarding, onboardingDismissed), [onboardingDismissed]);

  const loadAdminData = useCallback(async () => {
    const [productResult, categoryResult, brandResult, dashboardResult, analyticsResult, settingsResult, inventoryResult, bannerResult, profileResult] = await Promise.all([
      adminService.products("limit=100"), adminService.categories(), adminService.brands(), adminService.dashboard(),
      adminService.analytics(), adminService.settings(), adminService.inventoryLogs(), adminService.banners(), adminService.profile(),
    ]);
    setProducts((productResult.data || []).map(mapAdminProduct));
    setCategories((categoryResult.data || []).map(mapCatalogEntry));
    setBrands((brandResult.data || []).map(mapCatalogEntry));
    setDashboard(dashboardResult.data);
    setAnalytics(analyticsResult.data);
    setSettings(settingsResult.data);
    setInventoryLog((inventoryResult.data || []).map((entry) => ({
      ...entry, id: entry._id, product: entry.product?.name || "Product", change: entry.delta > 0 ? `+${entry.delta}` : String(entry.delta), date: entry.createdAt,
    })));
    setBanners(bannerResult.data || []);
    const admin = profileResult.data;
    const name = admin.username;
    setUser({ ...admin, name, email: admin.username, role: admin.role === "super_admin" ? "Super Admin" : "Admin", avatar: name.slice(0, 2).toUpperCase() });
  }, []);

  useEffect(() => {
    let active = true;
    authService.restore().then(async (admin) => {
      if (!active) return;
      const name = admin.username;
      setUser({ ...admin, name, email: admin.username, role: admin.role === "super_admin" ? "Super Admin" : "Admin", avatar: name.slice(0, 2).toUpperCase() });
      await loadAdminData();
    }).catch(() => { if (active) setUser(null); }).finally(() => { if (active) setAuthReady(true); });
    return () => { active = false; };
  }, [loadAdminData]);

  // Load Editorial Fonts + GSAP CDN
  useEffect(() => {
    if (!document.getElementById("th-admin-fonts")) {
      const link = document.createElement("link");
      link.id = "th-admin-fonts";
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,500;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap";
      document.head.appendChild(link);
    }

    if (window.gsap) return;
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js";
    s.async = true;
    s.onload = () => setGsapReady(true);
    document.body.appendChild(s);
  }, []);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setCommandOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const can = useCallback(
    (perm) => {
      if (!user) return false;
      const roleDef = ROLES[user.role] || ROLES.Editor;
      return roleDef.permissions.includes(perm);
    },
    [user]
  );

  const navigate = useCallback((path, param = null) => {
    setRoute(path);
    setRouteParam(param);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const notify = useCallback((message, type = "success", undoAction = null) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type, undoAction }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const confirm = useCallback(
    ({ title, message, confirmLabel = "Confirm", destructive = true, onConfirm }) => {
      setConfirmState({ title, message, confirmLabel, destructive, onConfirm });
    },
    []
  );

  const login = useCallback(
    async (credentials) => {
      try {
        const admin = await authService.login(credentials.username, credentials.password);
        const name = admin.username;
        setUser({ ...admin, name, email: admin.username, role: admin.role === "super_admin" ? "Super Admin" : "Admin", avatar: name.slice(0, 2).toUpperCase() });
        setRoute("/admin");
        notify(`Welcome back, ${admin.username}`);
        // Do not hold the sign-in transition on nine independent admin data requests.
        loadAdminData().catch((error) => notify(`Signed in, but some admin data could not be loaded: ${error.message}`, "error"));
        return true;
      } catch (error) { notify(error.message, "error"); return false; }
    },
    [loadAdminData, notify]
  );

  const logout = useCallback(async () => {
    try { await authService.logout(); } catch (error) { notify(error.message, "error"); }
    setUser(null);
    notify("You have been signed out safely.", "info");
  }, [notify]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = {
    user,
    setUser,
    login,
    logout,
    can,
    route,
    routeParam,
    navigate,
    products,
    setProducts,
    orders,
    setOrders,
    customers,
    setCustomers,
    categories,
    setCategories,
    brands,
    setBrands,
    discounts,
    setDiscounts,
    homepage,
    setHomepage,
    reviews,
    setReviews,
    notifications,
    setNotifications,
    unreadCount,
    settings,
    dashboard,
    setSettings,
    inventoryLog,
    setInventoryLog,
    onboardingDismissed,
    setOnboardingDismissed,
    toasts,
    notify,
    dismissToast,
    confirm,
    confirmState,
    setConfirmState,
    commandOpen,
    setCommandOpen,
    createOrderOpen,
    setCreateOrderOpen,
    gsapReady,
    authReady, analytics, banners, setBanners, loadAdminData,
  };

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

/* ============================================================================
   7. REUSABLE DESIGN SYSTEM PRIMITIVES
   ============================================================================ */

function StatusBadge({ status }) {
  const s = String(status || "").toLowerCase();
  let cls = "bg-neutral-100 text-[#0D0D0D] border-[#0D0D0D]/15";

  if (["published", "delivered", "paid", "approved", "active", "healthy", "vip"].includes(s)) {
    cls = "bg-[#128C7E]/10 text-[#0F6E63] border-[#128C7E]/25";
  } else if (["pending", "processing", "low stock", "confirmed", "shipped", "new"].includes(s)) {
    cls = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (["cancelled", "refunded", "out of stock", "out_of_stock", "rejected"].includes(s)) {
    cls = "bg-[#D9381E]/10 text-[#D9381E] border-[#D9381E]/25";
  } else if (["draft", "archived", "inactive"].includes(s)) {
    cls = "bg-neutral-100 text-[#63615C] border-neutral-200";
  }

  const label = String(status || "").replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] uppercase border rounded-full whitespace-nowrap ${cls}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function HelpTooltip({ text }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center ml-1.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label="Help information"
        className="w-4 h-4 rounded-full border border-[#0D0D0D]/30 text-[10px] font-bold text-[#63615C] hover:bg-[#0D0D0D] hover:text-white flex items-center justify-center transition-colors"
      >
        ?
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 p-3 bg-[#0D0D0D] text-white text-[11px] leading-relaxed rounded-lg shadow-xl z-50 pointer-events-none">
          {text}
        </span>
      )}
    </span>
  );
}

function PageHeader({ title, subtitle, breadcrumb, actions }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-7 border-b border-[#0D0D0D]/10">
      <div>
        {breadcrumb && (
          <p className="text-[10px] font-bold tracking-[0.24em] uppercase text-[#63615C] mb-2">
            {breadcrumb}
          </p>
        )}
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl md:text-4xl tracking-tight text-[#0D0D0D] uppercase">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-[#63615C] mt-1.5 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

function StatCard({ label, value, change, positive = true, note = "vs previous month", accent = false }) {
  return (
    <div
      className={`p-5 rounded-xl border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] ${
        accent
          ? "bg-[#0D0D0D] text-white border-[#0D0D0D]"
          : "bg-white text-[#0D0D0D] border-[#0D0D0D]/10"
      }`}
    >
      <p
        className={`text-[10px] font-bold tracking-[0.2em] uppercase ${
          accent ? "text-white/60" : "text-[#63615C]"
        }`}
      >
        {label}
      </p>
      <p className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-2.5">
        {value}
      </p>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span
          className={`font-bold ${
            positive
              ? accent
                ? "text-[#4CE0CE]"
                : "text-[#128C7E]"
              : "text-[#D9381E]"
          }`}
        >
          {positive ? "↑" : "↓"} {change}
        </span>
        <span className={accent ? "text-white/50 text-[11px]" : "text-[#63615C] text-[11px]"}>
          {note}
        </span>
      </div>
    </div>
  );
}

function EmptyState({ title, description, ctaLabel, onCta, secondaryLabel, onSecondary }) {
  return (
    <div className="py-16 px-6 text-center bg-[#F7F5F0]/70 border border-dashed border-[#0D0D0D]/20 rounded-2xl">
      <p className="font-display font-bold text-xl uppercase text-[#0D0D0D]">{title}</p>
      <p className="text-sm text-[#63615C] mt-2 max-w-md mx-auto">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {ctaLabel && (
          <button
            type="button"
            onClick={onCta}
            className="px-6 py-3 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.18em] uppercase rounded-lg hover:bg-[#222] transition-colors"
          >
            {ctaLabel}
          </button>
        )}
        {secondaryLabel && (
          <button
            type="button"
            onClick={onSecondary}
            className="px-6 py-3 bg-white border border-[#0D0D0D]/20 text-[#0D0D0D] text-xs font-bold tracking-[0.18em] uppercase rounded-lg hover:border-[#0D0D0D]"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  );
}

function ConfirmDialog() {
  const { confirmState, setConfirmState } = useAdmin();
  if (!confirmState) return null;

  return (
    <div className="fixed inset-0 z-[150] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-white rounded-2xl p-6 sm:p-7 shadow-2xl border border-[#0D0D0D]/10 animate-modalIn"
      >
        <h2 className="font-display font-extrabold text-xl uppercase text-[#0D0D0D]">
          {confirmState.title}
        </h2>
        <p className="text-sm text-[#63615C] mt-2.5 leading-relaxed">{confirmState.message}</p>
        <div className="mt-7 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setConfirmState(null)}
            className="px-5 py-2.5 text-xs font-bold tracking-[0.16em] uppercase border border-[#0D0D0D]/20 rounded-lg hover:border-[#0D0D0D]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              confirmState.onConfirm?.();
              setConfirmState(null);
            }}
            className={`px-5 py-2.5 text-xs font-bold tracking-[0.16em] uppercase text-white rounded-lg ${
              confirmState.destructive
                ? "bg-[#D9381E] hover:bg-[#b82d16]"
                : "bg-[#0D0D0D] hover:bg-[#222]"
            }`}
          >
            {confirmState.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function ToastContainer() {
  const { toasts, dismissToast } = useAdmin();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:right-6 z-[160] flex flex-col gap-2.5 sm:max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="bg-[#0D0D0D] text-white px-4 py-3.5 rounded-xl shadow-2xl border border-white/10 flex items-center justify-between gap-3 animate-slideUp"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                t.type === "error"
                  ? "bg-[#D9381E]"
                  : t.type === "warning"
                  ? "bg-amber-400"
                  : "bg-[#4CE0CE]"
              }`}
            />
            <span className="text-xs font-medium leading-snug">{t.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {t.undoAction && (
              <button
                type="button"
                onClick={() => {
                  t.undoAction();
                  dismissToast(t.id);
                }}
                className="text-[11px] font-bold uppercase tracking-wider text-[#E8C5B0] hover:underline"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-white/50 hover:text-white"
            >
              <Icons.Close className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    navigate,
    setCreateOrderOpen,
    products,
    orders,
    customers,
  } = useAdmin();
  const [query, setQuery] = useState("");

  if (!commandOpen) return null;

  const q = query.trim().toLowerCase();

  const quickActions = [
    { label: "Add New Product", hint: "Products", run: () => navigate("/admin/products/new") },
    { label: "Create Manual / WhatsApp Order", hint: "Orders", run: () => setCreateOrderOpen(true) },
    { label: "Upload Products (CSV / Excel)", hint: "Bulk Import", run: () => navigate("/admin/products/import") },
    { label: "View All Orders", hint: "Navigation", run: () => navigate("/admin/orders") },
    { label: "Open Sales Analytics", hint: "Analytics", run: () => navigate("/admin/analytics") },
    { label: "Manage Homepage Campaigns", hint: "CMS", run: () => navigate("/admin/homepage") },
    { label: "Open Store & WhatsApp Settings", hint: "Settings", run: () => navigate("/admin/settings") },
  ].filter((a) => !q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q));

  const matchedProducts = q
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q)
        )
        .slice(0, 4)
    : [];

  const matchedOrders = q
    ? orders
        .filter(
          (o) =>
            o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)
        )
        .slice(0, 3)
    : [];

  const matchedCustomers = q
    ? customers
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
        )
        .slice(0, 3)
    : [];

  return (
    <div className="fixed inset-0 z-[155] bg-black/55 backdrop-blur-sm flex items-start justify-center pt-[12vh] p-4">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-[#0D0D0D]/15 overflow-hidden animate-modalIn">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#0D0D0D]/10">
          <Icons.Search className="w-4 h-4 text-[#63615C]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, orders, customers, or type a command..."
            className="flex-1 text-sm bg-transparent focus:outline-none placeholder:text-[#63615C]"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="text-[10px] font-bold tracking-widest uppercase px-2 py-1 bg-neutral-100 rounded text-[#63615C]"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {matchedProducts.length > 0 && (
            <div>
              <p className="px-3 text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C] mb-1.5">
                Products
              </p>
              {matchedProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    navigate("/admin/products/edit", p.id);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg hover:bg-[#F7F5F0] flex items-center justify-between text-left"
                >
                  <span className="text-sm font-medium text-[#0D0D0D]">
                    {p.brand} — {p.name}
                  </span>
                  <span className="text-xs text-[#63615C]">{formatINR(p.salePrice)}</span>
                </button>
              ))}
            </div>
          )}

          {matchedOrders.length > 0 && (
            <div>
              <p className="px-3 text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C] mb-1.5">
                Orders
              </p>
              {matchedOrders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    navigate("/admin/orders/detail", o.id);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg hover:bg-[#F7F5F0] flex items-center justify-between text-left"
                >
                  <span className="text-sm font-medium text-[#0D0D0D]">
                    #{o.id} — {o.customerName}
                  </span>
                  <StatusBadge status={o.status} />
                </button>
              ))}
            </div>
          )}

          {matchedCustomers.length > 0 && (
            <div>
              <p className="px-3 text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C] mb-1.5">
                Customers
              </p>
              {matchedCustomers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    navigate("/admin/customers/detail", c.id);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg hover:bg-[#F7F5F0] flex items-center justify-between text-left"
                >
                  <span className="text-sm font-medium text-[#0D0D0D]">{c.name}</span>
                  <span className="text-xs text-[#63615C]">{c.city}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <p className="px-3 text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C] mb-1.5">
              Quick Commands
            </p>
            {quickActions.map((act) => (
              <button
                key={act.label}
                type="button"
                onClick={() => {
                  setCommandOpen(false);
                  act.run();
                }}
                className="w-full px-3 py-2.5 rounded-lg hover:bg-[#F7F5F0] flex items-center justify-between text-left"
              >
                <span className="text-sm font-medium text-[#0D0D0D]">{act.label}</span>
                <span className="text-[10px] font-bold tracking-[0.16em] uppercase text-[#63615C]">
                  {act.hint}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   8. PROTECTED LOGIN SCREEN (Editorial Luxury + 1-Click Role Demo)
   ============================================================================ */

function LoginScreen() {
  const { login } = useAdmin();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSigningIn) return;
    setIsSigningIn(true);
    const success = await login({ username, password });
    if (!success) setIsSigningIn(false);
  };

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Editorial Visual */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#0D0D0D] text-white p-14 flex-col justify-between overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1400&q=85"
          alt="Trendy Hubs Editorial"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="relative z-10">
          <p className="font-display font-extrabold text-xl tracking-[0.26em] uppercase">
            TRENDY HUBS
          </p>
          <p className="text-[11px] tracking-[0.28em] uppercase text-[#E8C5B0] mt-1">
            COMMERCE COMMAND CENTER
          </p>
        </div>
        <div className="relative z-10 max-w-md">
          <h2 className="font-display font-extrabold text-5xl leading-[0.98] uppercase">
            CURATE. <span className="font-serif italic font-normal lowercase">manage.</span>{" "}
            SCALE.
          </h2>
          <p className="text-sm text-white/75 mt-4 leading-relaxed">
            Control your entire fashion catalog, WhatsApp orders, inventory, and editorial
            campaigns from one serene workspace.
          </p>
        </div>
      </div>

      {/* Right Sign-in Form */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <p className="text-[11px] font-bold tracking-[0.28em] uppercase text-[#63615C]">
            ADMINISTRATION PORTAL
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl uppercase mt-2">
            SIGN IN TO TRENDY HUBS
          </h1>
          <p className="text-sm text-[#63615C] mt-2">
            Sign in with the administrator credentials configured for this store.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5" aria-busy={isSigningIn}>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.2em] uppercase mb-1.5">
                Admin Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                disabled={isSigningIn}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm focus:outline-none focus:border-[#0D0D0D]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[0.2em] uppercase mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                disabled={isSigningIn}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm focus:outline-none focus:border-[#0D0D0D]"
              />
            </div>


            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full py-4 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.22em] uppercase rounded-lg hover:bg-[#222] transition-colors disabled:opacity-70 disabled:cursor-wait inline-flex items-center justify-center gap-2"
            >
              {isSigningIn && <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white/35 border-t-white animate-spin" />}
              {isSigningIn ? "Signing in…" : "ENTER COMMAND CENTER"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   9. ADMIN LAYOUT (Sidebar, Topbar, Mobile Drawer & Mobile Bottom Bar)
   ============================================================================ */

const NAV_ITEMS = [
  { path: "/admin", label: "Dashboard", icon: Icons.Dashboard },
  { path: "/admin/analytics", label: "Analytics", icon: Icons.Analytics },
  { path: "/admin/products", label: "Products", icon: Icons.Products },
  { path: "/admin/categories", label: "Categories", icon: Icons.Categories },
  { path: "/admin/brands", label: "Brands", icon: Icons.Brands },
  { path: "/admin/inventory", label: "Inventory", icon: Icons.Inventory },
  { path: "/admin/products/import", label: "Bulk Import", icon: Icons.Products },
  { path: "/admin/homepage", label: "Homepage & Banners", icon: Icons.Homepage },
  { path: "/admin/settings", label: "Settings", icon: Icons.Settings },
];

function AdminLayout({ children }) {
  const {
    user,
    logout,
    route,
    navigate,
    unreadCount,
    setCommandOpen,
    orders,
    products,
    gsapReady,
  } = useAdmin();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const contentRef = useRef(null);

  const pendingOrdersCount = orders.filter((o) => o.status === "Pending").length;
  const lowStockCount = products.filter((p) => (p.variants?.length ? p.variants.reduce((n, v) => n + Number(v.stock || 0), 0) : Number(p.stock || 0)) <= p.lowStockThreshold).length;

  // Subtle GSAP page-transition animation on route change
  useEffect(() => {
    if (!gsapReady || !window.gsap || !contentRef.current) return;
    window.gsap.fromTo(
      contentRef.current,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.35, ease: "power2.out", clearProps: "transform" }
    );
  }, [route, gsapReady]);

  const SidebarContent = ({ onNav } = {}) => (
    <div className="flex flex-col h-full bg-white border-r border-[#0D0D0D]/10">
      {/* Brand Header */}
      <div className="px-6 py-5 border-b border-[#0D0D0D]/10 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            navigate("/admin");
            onNav?.();
          }}
          className="text-left"
        >
          <p className="font-display font-extrabold text-base tracking-[0.22em] uppercase text-[#0D0D0D]">
            TRENDY HUBS
          </p>
          <p className="text-[9px] font-bold tracking-[0.3em] uppercase text-[#D9381E] mt-0.5">
            ADMIN PANEL
          </p>
        </button>
        {onNav && (
          <button
            type="button"
            onClick={onNav}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 text-[#63615C]"
          >
            <Icons.Close className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const IconComp = item.icon;
          const isActive =
            route === item.path ||
            (item.path !== "/admin" && route.startsWith(item.path));

          let badge = null;
          if (item.path === "/admin/orders" && pendingOrdersCount > 0) badge = pendingOrdersCount;
          if (item.path === "/admin/inventory" && lowStockCount > 0) badge = lowStockCount;
          if (item.path === "/admin/notifications" && unreadCount > 0) badge = unreadCount;

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                navigate(item.path);
                onNav?.();
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold tracking-[0.04em] transition-all ${
                isActive
                  ? "bg-[#0D0D0D] text-white"
                  : "text-[#0D0D0D]/75 hover:bg-[#F7F5F0] hover:text-[#0D0D0D]"
              }`}
            >
              <span className="flex items-center gap-3">
                <IconComp className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {badge !== null && (
                <span
                  className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                    isActive
                      ? "bg-white text-[#0D0D0D]"
                      : "bg-[#D9381E]/10 text-[#D9381E]"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="p-3 border-t border-[#0D0D0D]/10 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            navigate("/admin/profile");
            onNav?.();
          }}
          className="w-full p-2.5 rounded-lg hover:bg-[#F7F5F0] flex items-center gap-3 text-left transition-colors"
        >
          <AdminAvatar user={user} className="w-9 h-9 text-xs" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#0D0D0D] truncate">{user?.name}</p>
            <p className="text-[10px] text-[#63615C] truncate">{user?.role}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={logout}
          className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-[#63615C] hover:text-[#D9381E] hover:bg-[#D9381E]/5 flex items-center gap-2.5 transition-colors"
        >
          <Icons.Logout className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-panel min-h-screen bg-[#F7F5F0]/55 text-[#0D0D0D] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {SidebarContent()}
      </aside>

      {/* Mobile / Tablet Slide-out Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-sm lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full animate-slideRight">
            {SidebarContent({ onNav: () => setSidebarOpen(false) })}
          </div>
          <div className="flex-1" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#0D0D0D]/10 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-[#0D0D0D]"
            >
              <Icons.Menu className="w-5 h-5" />
            </button>

            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex items-center gap-2.5 px-3.5 py-2 bg-[#F7F5F0] hover:bg-[#EAE6DF]/80 border border-[#0D0D0D]/10 rounded-lg text-xs text-[#63615C] w-44 sm:w-72 md:w-80 transition-colors"
            >
              <Icons.Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate flex-1 text-left">Search Trendy Hubs...</span>
              <span className="hidden sm:inline text-[10px] font-bold px-1.5 py-0.5 bg-white border border-[#0D0D0D]/10 rounded">
                ⌘K
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/admin/products/new")}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 bg-[#0D0D0D] text-white text-[11px] font-bold tracking-[0.16em] uppercase rounded-lg hover:bg-[#222] transition-colors"
            >
              <Icons.Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/admin/profile")}
              title={`${user?.name} (${user?.role})`}
              className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E]"
            >
              <AdminAvatar user={user} className="w-9 h-9 text-xs" />
            </button>
          </div>
        </header>

        {/* Active Page View */}
        <main ref={contentRef} className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-12 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#0D0D0D]/10 grid grid-cols-5 h-16"
      >
        {[
          { path: "/admin", label: "Home", icon: Icons.Dashboard },
          { path: "/admin/orders", label: "Orders", icon: Icons.Orders },
          { path: "/admin/products", label: "Products", icon: Icons.Products },
          { path: "/admin/inventory", label: "Stock", icon: Icons.Inventory },
        ].map((item) => {
          const IconComp = item.icon;
          const active = route === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
                active ? "text-[#0D0D0D]" : "text-[#63615C]"
              }`}
            >
              <IconComp className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[10px] font-bold text-[#63615C]"
        >
          <Icons.Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}

/* ============================================================================
   10. ADMIN DASHBOARD (Live Clock, Catalog Snapshot & Quick Navigation)
   ============================================================================ */

function DashboardView() {
  const { user, products, brands, categories, dashboard, navigate } = useAdmin();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeProducts = products.filter((product) => product.status === "published" || product.status === "active").length;
  const draftProducts = products.filter((product) => product.status === "draft").length;
  const archivedProducts = products.filter((product) => product.status === "archived").length;
  const productDetails = [
    { label: "Total Products", value: dashboard?.catalog?.totalProducts ?? products.length, detail: "Products in your catalog", icon: Icons.Products, route: "/admin/products", tone: "bg-[#F7F5F0]" },
    { label: "Published", value: dashboard?.catalog?.activeProducts ?? activeProducts, detail: "Live in your storefront", icon: Icons.Check, route: "/admin/products", tone: "bg-[#128C7E]/10" },
    { label: "Drafts", value: draftProducts, detail: "Saved for later", icon: Icons.Edit, route: "/admin/products", tone: "bg-[#EAE6DF]" },
    { label: "Archived", value: archivedProducts, detail: "Hidden from the storefront", icon: Icons.Inventory, route: "/admin/products", tone: "bg-[#F7F5F0]" },
  ];
  const quickLinks = NAV_ITEMS.filter((item) => item.path !== "/admin");
  const dateLabel = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
  const clockParts = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).formatToParts(now);
  const timePart = (type) => clockParts.find((part) => part.type === type)?.value || "00";

  return (
    <div className="space-y-7 sm:space-y-9">
      {/* Welcome and live clock */}
      <section className="relative isolate overflow-hidden rounded-[1.75rem] border border-[#0D0D0D]/[0.06] bg-[#F7F5F0] shadow-[0_20px_60px_rgba(13,13,13,0.08)] animate-fadeIn">
        <div className="pointer-events-none absolute -left-28 -top-36 h-80 w-80 rounded-full bg-white/90 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-[#128C7E]/10 blur-3xl" />
        <div className="relative grid gap-7 p-5 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10 lg:p-10 xl:p-12">
          <div className="relative z-10 py-2 sm:py-5">
            <div className="mb-9 flex items-center gap-3">
            <img
  src="/th_favicon2.png"
  alt="Trendy Hubs"
  className="h-10 w-10 rounded-xl object-contain"
/>
              <span className="h-8 w-px bg-[#0D0D0D]/15" />
              <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C]">Trendy Hubs <span className="mx-1 text-[#128C7E]">·</span> Admin Studio</span>
            </div>
            <div className="mb-5 h-1.5 w-14 rounded-full bg-[#128C7E]/55" />
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-[#0D0D0D] sm:text-5xl lg:text-6xl xl:text-[4.25rem]">
              {getGreeting()},<br /><span className="mt-1 inline-block font-medium text-[#128C7E]">{user?.name?.split(" ")[0] || "Admin"}.</span>
            </h1>
            <p className="mt-6 max-w-lg text-sm leading-7 text-[#63615C] sm:text-base">Your store is ready when you are. Here’s a clear view of your catalog and the tools to keep everything moving.</p>
          </div>

          <div className="relative overflow-hidden rounded-[1.5rem] border border-[#B7D8D0]/25 bg-gradient-to-br from-[#102D27] via-[#0D211D] to-[#09130F] p-5 text-white shadow-[0_22px_55px_rgba(8,28,23,0.2)] sm:p-7 lg:p-8 xl:p-9">
            <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[#128C7E]/25 blur-3xl" />
            <div className="relative">
              <div className="flex items-center justify-between gap-4">
                <p className="text-[10px] font-bold tracking-[0.22em] uppercase text-[#B7D8D0]">Local store time</p>
              </div>
              <div className="mt-7 flex items-baseline gap-2 whitespace-nowrap tabular-nums">
                <span aria-label={`Current time ${timePart("hour")}:${timePart("minute")}:${timePart("second")} ${timePart("dayPeriod")}`} className="text-[clamp(3.25rem,7vw,6rem)] font-medium leading-none tracking-[-0.055em]">{timePart("hour")}:{timePart("minute")}</span>
                <span className="text-2xl font-medium tracking-tight text-white/45 sm:text-3xl">:{timePart("second")}</span>
                <span className="ml-1 rounded-lg bg-[#B7D8D0] px-2.5 py-1 text-sm font-bold uppercase tracking-wide text-[#102D27] sm:text-base">{timePart("dayPeriod")}</span>
              </div>
              <div className="mt-7 flex items-center gap-3 border-t border-white/15 pt-5">
                <div><p className="text-[9px] font-semibold tracking-[0.18em] uppercase text-white/45">Today</p><p className="mt-0.5 text-sm font-medium text-white/90 sm:text-base">{dateLabel}</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product snapshot */}
      <section className="animate-fadeIn" style={{ animationDelay: "100ms" }}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.24em] uppercase text-[#63615C]">CATALOG SNAPSHOT</p>
            <h2 className="mt-1 font-display text-xl font-extrabold uppercase">Quick product details</h2>
          </div>
          <button type="button" onClick={() => navigate("/admin/products")} className="text-[10px] font-bold tracking-[0.15em] uppercase underline underline-offset-4 hover:text-[#128C7E]">Manage products</button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {productDetails.map((detail, index) => {
            const Icon = detail.icon;
            return <button key={detail.label} type="button" onClick={() => navigate(detail.route)} style={{ animationDelay: `${index * 70}ms` }} className="group flex items-center gap-4 rounded-2xl border border-[#0D0D0D]/10 bg-white p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#0D0D0D]/25 hover:shadow-lg animate-fadeIn">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${detail.tone} transition-transform duration-300 group-hover:scale-110`}><Icon className="h-5 w-5 text-[#0D0D0D]" /></span>
              <span className="min-w-0"><span className="block text-[10px] font-bold tracking-[0.18em] uppercase text-[#63615C]">{detail.label}</span><span className="mt-1 block font-display text-3xl font-extrabold leading-none tabular-nums">{detail.value}</span><span className="mt-1.5 block truncate text-[11px] text-[#777]">{detail.detail}</span></span>
              <Icons.ArrowRight className="ml-auto h-4 w-4 shrink-0 text-[#999] transition-all duration-300 group-hover:translate-x-1 group-hover:text-[#0D0D0D]" />
            </button>;
          })}
        </div>
      </section>

      {/* Brand directory preview */}
      <section className="rounded-2xl border border-[#0D0D0D]/10 bg-white p-5 shadow-sm sm:p-7 animate-fadeIn" style={{ animationDelay: "180ms" }}>
        <div className="mb-5 flex items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold tracking-[0.24em] uppercase text-[#63615C]">YOUR BRAND DIRECTORY</p><h2 className="mt-1 font-display text-xl font-extrabold uppercase">Brands <span className="ml-1 text-[#128C7E]">{brands.length}</span></h2></div>
          <button type="button" onClick={() => navigate("/admin/brands")} className="text-[10px] font-bold tracking-[0.15em] uppercase underline underline-offset-4 hover:text-[#128C7E]">Manage brands</button>
        </div>
        {brands.length ? <div className="flex flex-wrap gap-2.5">{brands.slice(0, 12).map((brand, index) => <button key={brand.id || brand.name} type="button" onClick={() => navigate("/admin/brands")} style={{ animationDelay: `${index * 45}ms` }} className="group inline-flex items-center gap-2.5 rounded-full border border-[#0D0D0D]/10 bg-[#F7F5F0]/60 py-2 pl-2 pr-4 text-xs font-semibold transition-all duration-300 hover:-translate-y-0.5 hover:border-[#128C7E]/40 hover:bg-white hover:shadow-md animate-fadeIn">{brand.logo ? <img src={brand.logo} alt="" className="h-7 w-7 rounded-full bg-white object-contain p-1" /> : <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0D0D0D] text-[9px] font-bold text-white">{brand.name?.slice(0, 2).toUpperCase()}</span>}{brand.name}</button>)}</div> : <div className="rounded-xl border border-dashed border-[#0D0D0D]/15 bg-[#F7F5F0]/40 px-4 py-7 text-center"><p className="text-sm font-semibold">No brands added yet</p><p className="mt-1 text-xs text-[#63615C]">Add brands to organize your product catalog.</p></div>}
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#0D0D0D]/8 pt-4 text-xs text-[#63615C]"><span>{categories.length} categories</span><span>{dashboard?.inventory?.lowStockVariants ?? 0} low-stock variants</span></div>
      </section>

      {/* Quick navigation */}
      <section className="animate-fadeIn" style={{ animationDelay: "240ms" }}>
        <div className="mb-4"><p className="text-[10px] font-bold tracking-[0.24em] uppercase text-[#63615C]">SHORTCUTS</p><h2 className="mt-1 font-display text-xl font-extrabold uppercase">Quick navigation</h2></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickLinks.map((item, index) => {
            const Icon = item.icon;
            return <button key={item.path} type="button" onClick={() => navigate(item.path)} style={{ animationDelay: `${index * 55}ms` }} className="group flex min-h-24 items-center gap-4 rounded-2xl border border-[#0D0D0D]/10 bg-white p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#0D0D0D]/30 hover:shadow-lg animate-fadeIn"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F7F5F0] transition-all duration-300 group-hover:bg-[#0D0D0D] group-hover:text-white"><Icon className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{item.label}</span><span className="mt-1 block text-[10px] tracking-[0.1em] uppercase text-[#777]">Open section</span></span><Icons.ArrowRight className="h-4 w-4 text-[#999] transition-all duration-300 group-hover:translate-x-1 group-hover:text-[#0D0D0D]" /></button>;
          })}
        </div>
      </section>
    </div>
  );
}
/* ============================================================================
   11. ORDERS MANAGEMENT + ORDER DETAILS + CREATE MANUAL / WHATSAPP ORDER
   ============================================================================ */

const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Refunded",
];

// eslint-disable-next-line no-unused-vars -- Retained legacy view; the backend has no order endpoints.
function OrdersView() {
  const { orders, setOrders, navigate, setCreateOrderOpen, notify, confirm } = useAdmin();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [selectedIds, setSelectedIds] = useState([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = orders.filter((o) => {
      if (statusFilter !== "All" && o.status !== statusFilter) return false;
      if (sourceFilter !== "All" && o.source !== sourceFilter) return false;
      if (
        q &&
        !o.id.toLowerCase().includes(q) &&
        !o.customerName.toLowerCase().includes(q) &&
        !o.customerPhone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    if (sortBy === "highest") list = [...list].sort((a, b) => b.total - a.total);
    if (sortBy === "lowest") list = [...list].sort((a, b) => a.total - b.total);
    if (sortBy === "oldest") list = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return list;
  }, [orders, search, statusFilter, sourceFilter, sortBy]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const applyBulkStatus = (nextStatus) => {
    setOrders((prev) =>
      prev.map((o) => (selectedIds.includes(o.id) ? { ...o, status: nextStatus } : o))
    );
    notify(`Updated ${selectedIds.length} order(s) to ${nextStatus}.`);
    setSelectedIds([]);
  };

  const handleBulkDelete = () => {
    confirm({
      title: `Delete ${selectedIds.length} Order(s)?`,
      message: "Selected orders will be permanently removed from your order history.",
      confirmLabel: "Delete Orders",
      onConfirm: () => {
        setOrders((prev) => prev.filter((o) => !selectedIds.includes(o.id)));
        notify(`${selectedIds.length} order(s) deleted.`);
        setSelectedIds([]);
      },
    });
  };

  return (
    <div>
      <PageHeader
        breadcrumb="COMMERCE / ORDERS"
        title="Orders"
        subtitle="Track website, WhatsApp, Instagram, and manual orders in one place."
        actions={
          <button
            type="button"
            onClick={() => setCreateOrderOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.16em] uppercase rounded-lg"
          >
            <Icons.Plus className="w-4 h-4" />
            <span>Create Order</span>
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-4 mb-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Icons.Search className="w-4 h-4 text-[#63615C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Order ID, customer name, or phone..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#F7F5F0]/70 border border-[#0D0D0D]/10 rounded-lg text-sm focus:outline-none focus:border-[#0D0D0D]"
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3.5 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-xs font-semibold"
          >
            <option value="All">Source: All Channels</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Website">Website</option>
            <option value="Instagram">Instagram</option>
            <option value="Manual">Manual</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3.5 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-xs font-semibold"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="highest">Highest Amount</option>
            <option value="lowest">Lowest Amount</option>
          </select>
        </div>

        {/* Status Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {["All", ...ORDER_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? "bg-[#0D0D0D] text-white"
                  : "bg-[#F7F5F0] text-[#63615C] hover:text-[#0D0D0D]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="p-3 bg-[#0D0D0D] text-white rounded-xl flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold">{selectedIds.length} order(s) selected</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyBulkStatus("Processing")}
                className="px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded text-[11px] font-bold"
              >
                Mark Processing
              </button>
              <button
                type="button"
                onClick={() => applyBulkStatus("Shipped")}
                className="px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded text-[11px] font-bold"
              >
                Mark Shipped
              </button>
              <button
                type="button"
                onClick={() => applyBulkStatus("Delivered")}
                className="px-3 py-1.5 bg-[#128C7E] rounded text-[11px] font-bold"
              >
                Mark Delivered
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                className="px-3 py-1.5 bg-[#D9381E] rounded text-[11px] font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No orders match your filters"
          description="Try clearing your search or create a new order manually for a WhatsApp or phone customer."
          ctaLabel="+ Create Order"
          onCta={() => setCreateOrderOpen(true)}
        />
      ) : (
        <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#0D0D0D]/10 text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C] bg-[#F7F5F0]/50">
                  <th className="py-3.5 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filtered.length && filtered.length > 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? filtered.map((o) => o.id) : [])
                      }
                      aria-label="Select all orders"
                    />
                  </th>
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Channel</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0D0D0D]/10 text-sm">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F7F5F0]/50">
                    <td className="py-4 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(o.id)}
                        onChange={() => toggleSelect(o.id)}
                        aria-label={`Select order ${o.id}`}
                      />
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-display font-bold">#{o.id}</p>
                      <p className="text-[11px] text-[#63615C]">{formatDate(o.createdAt)}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-semibold">{o.customerName}</p>
                      <p className="text-xs text-[#63615C]">{o.customerPhone}</p>
                    </td>
                    <td className="py-4 px-4">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#128C7E]">
                        {o.source === "WhatsApp" && <Icons.WhatsApp className="w-3.5 h-3.5" />}
                        {o.source}
                      </span>
                    </td>
                    <td className="py-4 px-4 font-display font-bold">{formatINR(o.total)}</td>
                    <td className="py-4 px-4">
                      <StatusBadge status={o.paymentStatus} />
                    </td>
                    <td className="py-4 px-4">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => navigate("/admin/orders/detail", o.id)}
                        className="px-3.5 py-1.5 border border-[#0D0D0D]/20 rounded-lg text-xs font-bold hover:bg-[#0D0D0D] hover:text-white transition-colors"
                      >
                        View Order
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Order Cards */}
          <div className="md:hidden divide-y divide-[#0D0D0D]/10">
            {filtered.map((o) => (
              <div key={o.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-display font-bold">#{o.id}</p>
                    <p className="text-[11px] text-[#63615C]">{formatDate(o.createdAt)} · {o.source}</p>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{o.customerName}</span>
                  <span className="font-display font-bold">{formatINR(o.total)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/admin/orders/detail", o.id)}
                  className="w-full py-2.5 border border-[#0D0D0D] rounded-lg text-xs font-bold uppercase tracking-wider"
                >
                  Open Order Details
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// eslint-disable-next-line no-unused-vars -- Retained legacy view; the backend has no order endpoints.
function OrderDetailView() {
  const { routeParam, orders, setOrders, navigate, notify, confirm } = useAdmin();
  const order = orders.find((o) => o.id === routeParam);

  if (!order) {
    return (
      <EmptyState
        title="Order not found"
        description="This order may have been deleted."
        ctaLabel="Back to Orders"
        onCta={() => navigate("/admin/orders")}
      />
    );
  }

  const timelineSteps = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered"];
  const currentStepIdx = timelineSteps.indexOf(order.status);

  const updateOrderField = (field, value) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, [field]: value } : o)));
    notify(`Order #${order.id} updated to ${value}.`);
  };

  const contactOnWhatsApp = () => {
    const phone = order.customerPhone.replace(/\D/g, "");
    const msg = `Hello ${order.customerName}, this is Trendy Hubs regarding your order #${order.id} (Current Status: ${order.status}).`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate("/admin/orders")}
        className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] uppercase text-[#63615C] hover:text-[#0D0D0D] mb-4"
      >
        <Icons.ArrowLeft className="w-4 h-4" />
        <span>Back to Orders</span>
      </button>

      <PageHeader
        breadcrumb={`ORDERS / #${order.id}`}
        title={`Order #${order.id}`}
        subtitle={`Placed on ${formatDate(order.createdAt)} via ${order.source}`}
        actions={
          <>
            <button
              type="button"
              onClick={contactOnWhatsApp}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#128C7E] text-white text-xs font-bold tracking-[0.14em] uppercase rounded-lg"
            >
              <Icons.WhatsApp className="w-4 h-4" />
              <span>Message Customer</span>
            </button>
            <button
              type="button"
              onClick={() =>
                confirm({
                  title: `Cancel Order #${order.id}?`,
                  message: "The customer will need to be notified if they have already paid.",
                  confirmLabel: "Cancel Order",
                  onConfirm: () => updateOrderField("status", "Cancelled"),
                })
              }
              className="px-4 py-2.5 border border-[#D9381E]/30 text-[#D9381E] text-xs font-bold tracking-[0.14em] uppercase rounded-lg hover:bg-[#D9381E] hover:text-white transition-colors"
            >
              Cancel Order
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Timeline & Products */}
        <div className="lg:col-span-8 space-y-6">
          {/* Interactive Order Timeline */}
          <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="font-display font-bold text-base uppercase">Order Progress</h2>
              <select
                value={order.status}
                onChange={(e) => updateOrderField("status", e.target.value)}
                className="px-3.5 py-2 border border-[#0D0D0D] rounded-lg text-xs font-bold uppercase"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    Status: {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {timelineSteps.map((step, idx) => {
                const reached = currentStepIdx >= idx && currentStepIdx !== -1;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => updateOrderField("status", step)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      reached
                        ? "bg-[#0D0D0D] text-white border-[#0D0D0D]"
                        : "bg-[#F7F5F0]/60 text-[#63615C] border-[#0D0D0D]/10 hover:border-[#0D0D0D]"
                    }`}
                  >
                    <p className="text-[10px] font-bold opacity-60">0{idx + 1}</p>
                    <p className="text-xs font-bold mt-1">{step}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Items Ordered */}
          <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6">
            <h2 className="font-display font-bold text-base uppercase mb-4">
              Items ({order.items.length})
            </h2>
            <div className="divide-y divide-[#0D0D0D]/10">
              {order.items.map((item, idx) => (
                <div key={idx} className="py-4 flex items-center gap-4">
                  <img
                    src={item.image || undefined}
                    alt={item.name}
                    className="w-16 h-20 object-cover rounded-lg bg-neutral-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#63615C]">
                      {item.brand}
                    </p>
                    <p className="font-display font-bold text-sm truncate">{item.name}</p>
                    <p className="text-xs text-[#63615C] mt-0.5">
                      Size: {item.size} · Color: {item.color} · Qty: {item.quantity}
                    </p>
                  </div>
                  <p className="font-display font-bold text-sm shrink-0">
                    {formatINR(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-[#0D0D0D]/10 space-y-2 text-sm">
              <div className="flex justify-between text-[#63615C]">
                <span>Discount</span>
                <span>-{formatINR(order.discount || 0)}</span>
              </div>
              <div className="flex justify-between text-[#63615C]">
                <span>Shipping</span>
                <span>{order.shipping ? formatINR(order.shipping) : "FREE"}</span>
              </div>
              <div className="flex justify-between font-display font-extrabold text-lg pt-2">
                <span>Total</span>
                <span>{formatINR(order.total)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Customer & Payment Info */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 space-y-3">
            <h2 className="font-display font-bold text-base uppercase">Customer Details</h2>
            <p className="font-bold text-sm">{order.customerName}</p>
            <p className="text-xs text-[#63615C]">{order.customerEmail}</p>
            <p className="text-xs text-[#63615C]">{order.customerPhone}</p>
            <div className="pt-3 border-t border-[#0D0D0D]/10">
              <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#63615C] mb-1">
                Shipping Address
              </p>
              <p className="text-xs leading-relaxed text-[#0D0D0D]">{order.shippingAddress}</p>
            </div>
          </div>

          <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base uppercase">Payment</h2>
              <StatusBadge status={order.paymentStatus} />
            </div>
            <p className="text-xs text-[#63615C]">Method: {order.paymentMethod}</p>
            <p className="text-xs text-[#63615C]">Transaction ID: {order.transactionId}</p>
            {order.paymentStatus !== "Paid" && (
              <button
                type="button"
                onClick={() => updateOrderField("paymentStatus", "Paid")}
                className="w-full mt-2 py-2.5 bg-[#128C7E] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
              >
                Mark Payment Received
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// eslint-disable-next-line no-unused-vars -- Retained legacy modal; no order API is configured.
function CreateOrderModal() {
  const { createOrderOpen, setCreateOrderOpen, customers, products, setOrders, notify } = useAdmin();
  const [customerId, setCustomerId] = useState(customers[0]?.id || "");
  const [productId, setProductId] = useState(products[0]?.id || "");
  const [size, setSize] = useState("M");
  const [color, setColor] = useState("Obsidian Black");
  const [qty, setQty] = useState(1);
  const [source, setSource] = useState("WhatsApp");
  const [paymentStatus, setPaymentStatus] = useState("Pending");

  if (!createOrderOpen) return null;

  const selectedCustomer = customers.find((c) => c.id === customerId) || customers[0];
  const selectedProduct = products.find((p) => p.id === productId) || products[0];

  const handleCreate = (e) => {
    e.preventDefault();
    if (!selectedCustomer || !selectedProduct) return;
    const newId = `TH-${Math.floor(10250 + Math.random() * 900)}`;
    const newOrder = {
      id: newId,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerEmail: selectedCustomer.email,
      customerPhone: selectedCustomer.phone,
      shippingAddress: selectedCustomer.address,
      source,
      whatsappStage: "Order Received",
      items: [
        {
          productId: selectedProduct.id,
          name: selectedProduct.name,
          brand: selectedProduct.brand,
          size,
          color,
          quantity: qty,
          price: selectedProduct.salePrice,
          image: selectedProduct.images[0] || "",
        },
      ],
      discount: 0,
      shipping: 0,
      total: selectedProduct.salePrice * qty,
      paymentMethod: source === "WhatsApp" ? "WhatsApp Concierge" : "Manual Entry",
      paymentStatus,
      transactionId: `MAN-${Date.now().toString().slice(-6)}`,
      status: "Pending",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setOrders((prev) => [newOrder, ...prev]);
    notify(`Order #${newId} created successfully.`);
    setCreateOrderOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[140] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto animate-modalIn">
        <div className="flex items-center justify-between pb-4 border-b border-[#0D0D0D]/10 mb-5">
          <div>
            <h2 className="font-display font-extrabold text-xl uppercase">Create Order Manually</h2>
            <p className="text-xs text-[#63615C]">For WhatsApp, Instagram, phone, or walk-in customers.</p>
          </div>
          <button type="button" onClick={() => setCreateOrderOpen(false)} className="p-1.5">
            <Icons.Close className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1.5">
              1. Select Customer
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1.5">
              2. Select Product
            </label>
            <select
              value={productId}
              onChange={(e) => {
                const nextP = products.find((p) => p.id === e.target.value);
                setProductId(e.target.value);
                if (nextP) {
                  setSize(nextP.sizes[0] || "M");
                  setColor(nextP.colors[0] || "Black");
                }
              }}
              className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} — {p.name} ({formatINR(p.salePrice)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Size
              </label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full px-3 py-2 border border-[#0D0D0D]/20 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Color
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full px-3 py-2 border border-[#0D0D0D]/20 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 border border-[#0D0D0D]/20 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Order Channel
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="Instagram">Instagram</option>
                <option value="Phone">Phone</option>
                <option value="Manual">Manual / Walk-in</option>
                <option value="Website">Website</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full px-3 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
              >
                <option value="Pending">Pending (COD / Unpaid)</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
          </div>

          <div className="p-4 bg-[#F7F5F0] rounded-xl flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#63615C]">
              Order Total
            </span>
            <span className="font-display font-extrabold text-xl">
              {formatINR((selectedProduct?.salePrice || 0) * qty)}
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOrderOpen(false)}
              className="px-5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-xs font-bold uppercase"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#0D0D0D] text-white rounded-lg text-xs font-bold tracking-[0.16em] uppercase"
            >
              Create Order
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
   12. PRODUCTS MANAGEMENT + 5-STEP GUIDED PRODUCT FORM + BULK CSV IMPORT
   ============================================================================ */

function ProductsView() {
  const { products, setProducts, categories, brands, navigate, notify, confirm } = useAdmin();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [brandFilter, setBrandFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [exportOpen, setExportOpen] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== "All" && p.category !== catFilter) return false;
      if (brandFilter !== "All" && p.brand !== brandFilter) return false;
      if (statusFilter !== "All" && p.status !== statusFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.brand.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, search, catFilter, brandFilter, statusFilter]);

  const handleDuplicate = (prod) => {
    const copy = {
      ...prod,
      id: `prod-${Date.now()}`,
      name: `${prod.name} (Copy)`,
      sku: `${prod.sku}-COPY`,
      status: "draft",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setProducts((prev) => [copy, ...prev]);
    notify(`Duplicated "${prod.name}" as Draft.`);
  };

  const handleArchive = async (prod) => {
    try {
      const result = await adminService.setProductStatus(prod.id, prod.status === "archived" ? "active" : "archived");
      setProducts((prev) => prev.map((p) => p.id === prod.id ? mapAdminProduct(result.data) : p));
      notify(prod.status === "archived" ? `"${prod.name}" restored to the store.` : `"${prod.name}" moved to archive.`);
    } catch (error) { notify(error.message, "error"); }
  };

  const handleDelete = (prod) => {
    confirm({
      title: "Delete Product?",
      message: `Are you sure you want to delete "${prod.name}"? This product and its information will be removed from the store.`,
      confirmLabel: "Delete Product",
      onConfirm: async () => {
        try {
          const result = await adminService.deleteProduct(prod.id);
          setProducts((prev) => prev.filter((p) => p.id !== prod.id));
          notify(result.cloudinaryCleanupFailed ? `"${prod.name}" deleted. Some image files need Cloudinary cleanup.` : `"${prod.name}" permanently deleted.`);
        } catch (error) { notify(error.message, "error"); }
      },
    });
  };

  const toggleProductSelection = (id) => setSelectedProducts((current) =>
    current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  );

  const handleBulkDelete = () => {
    const targets = products.filter((product) => selectedProducts.includes(product.id));
    if (!targets.length) return;
    confirm({
      title: `Delete ${targets.length} products?`,
      message: `This will permanently delete ${targets.length} selected products. This action cannot be undone.`,
      confirmLabel: `Delete ${targets.length} Products`,
      onConfirm: async () => {
        const results = await Promise.allSettled(targets.map((product) => adminService.deleteProduct(product.id)));
        const deletedIds = targets.filter((_, index) => results[index].status === "fulfilled").map((product) => product.id);
        setProducts((current) => current.filter((product) => !deletedIds.includes(product.id)));
        setSelectedProducts((current) => current.filter((id) => !deletedIds.includes(id)));
        const failedCount = results.length - deletedIds.length;
        notify(
          failedCount
            ? `${deletedIds.length} products deleted; ${failedCount} could not be deleted.`
            : `${deletedIds.length} products permanently deleted.`,
          failedCount ? "error" : "success"
        );
      },
    });
  };

  const handleExport = async (format) => {
    const rows = products.map((p) => ({
        name: p.name,
        brand: p.brand,
        category: p.category,
        sku: p.sku,
        price: p.price,
        salePrice: p.salePrice,
        stock: p.stock,
        status: p.status,
      }));
    if (!rows.length) {
      notify("There are no products to export.", "error");
      setExportOpen(false);
      return;
    }
    if (format === "excel") {
      try {
        await downloadXlsx("trendy-hubs-products.xlsx", rows);
        notify("Exported product catalog as an Excel workbook (.xlsx).");
      } catch (error) {
        notify(error.message || "Could not create the Excel workbook.", "error");
      }
    } else {
      downloadCSV("trendy-hubs-products.csv", rows);
      notify("Exported product catalog as CSV.");
    }
    setExportOpen(false);
  };

  return (
    <div>
      <PageHeader
        breadcrumb="CATALOG / PRODUCTS"
        title="Products"
        subtitle="Manage everything you sell on Trendy Hubs. Changes sync automatically with your storefront."
        actions={
          <>
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((open) => !open)}
                aria-expanded={exportOpen}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#0D0D0D]/20 text-xs font-bold tracking-[0.14em] uppercase rounded-lg hover:border-[#0D0D0D] transition-colors"
              >
                <Icons.Download className="w-4 h-4" />
                <span>Export</span>
              </button>
              {exportOpen && <div className="absolute right-0 top-full mt-2 z-30 min-w-48 p-1.5 bg-white border border-[#0D0D0D]/10 rounded-xl shadow-xl animate-fadeIn">
                <button type="button" onClick={() => handleExport("csv")} className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-semibold hover:bg-[#F7F5F0] transition-colors">CSV (.csv)</button>
                <button type="button" onClick={() => handleExport("excel")} className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-semibold hover:bg-[#F7F5F0] transition-colors">Excel workbook (.xlsx)</button>
              </div>}
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/products/import")}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#0D0D0D]/20 text-xs font-bold tracking-[0.14em] uppercase rounded-lg hover:border-[#0D0D0D]"
            >
              <Icons.Upload className="w-4 h-4" />
              <span>Upload Products</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin/products/new")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.16em] uppercase rounded-lg"
            >
              <Icons.Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          </>
        }
      />

      {/* Simple Beginner-Friendly Filter Bar */}
      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Icons.Search className="w-4 h-4 text-[#63615C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name, brand, or SKU..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#F7F5F0]/70 border border-[#0D0D0D]/10 rounded-lg text-sm focus:outline-none focus:border-[#0D0D0D]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-xs font-semibold"
        >
          <option value="All">Category: All</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-xs font-semibold"
        >
          <option value="All">Brand: All</option>
          {brands.map((b) => (
            <option key={b.id} value={b.name}>{b.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-xs font-semibold"
        >
          <option value="All">Status: All</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="out_of_stock">Out of Stock</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <label className="inline-flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={filtered.every((product) => selectedProducts.includes(product.id))}
              onChange={(event) => setSelectedProducts((current) => event.target.checked
                ? [...new Set([...current, ...filtered.map((product) => product.id)])]
                : current.filter((id) => !filtered.some((product) => product.id === id)))}
            />
            Select all {filtered.length} shown
          </label>
          {selectedProducts.length > 0 && (
            <button type="button" onClick={handleBulkDelete} className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D9381E] text-white text-xs font-bold uppercase tracking-wider rounded-lg">
              <Icons.Trash className="w-4 h-4" /> Delete selected ({selectedProducts.length})
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Your products will appear here after you add them or adjust your search filters."
          ctaLabel="+ Add Your First Product"
          onCta={() => navigate("/admin/products/new")}
          secondaryLabel="Upload CSV"
          onSecondary={() => navigate("/admin/products/import")}
        />
      ) : (
        <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#0D0D0D]/10 text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C] bg-[#F7F5F0]/50">
                  <th className="py-3.5 px-3"><span className="sr-only">Select</span></th>
                  <th className="py-3.5 px-5">Product</th>
                  <th className="py-3.5 px-4">SKU</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Price</th>
                  <th className="py-3.5 px-4">Stock</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0D0D0D]/10 text-sm">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F5F0]/50 group">
                    <td className="py-3.5 px-3"><input type="checkbox" aria-label={`Select ${p.name}`} checked={selectedProducts.includes(p.id)} onChange={() => toggleProductSelection(p.id)} /></td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3.5">
                        <img
                          src={p.images[0] || undefined}
                          alt={p.name}
                          className="w-12 h-14 object-cover rounded-lg bg-neutral-100 shrink-0 group-hover:scale-105 transition-transform"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#63615C]">
                            {p.brand}
                          </p>
                          <p className="font-display font-bold text-sm truncate max-w-[240px]">
                            {p.name}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#63615C]">{p.sku}</td>
                    <td className="py-3.5 px-4 text-xs font-medium">{p.category}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-display font-bold">{formatINR(p.salePrice)}</p>
                      {p.price > p.salePrice && (
                        <p className="text-[11px] text-[#63615C] line-through">{formatINR(p.price)}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-bold text-xs ${
                          p.stock === 0
                            ? "text-[#D9381E]"
                            : p.stock <= p.lowStockThreshold
                            ? "text-amber-700"
                            : "text-[#0D0D0D]"
                        }`}
                      >
                        {p.stock} left
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate("/admin/products/edit", p.id)}
                          className="px-2.5 py-1.5 border border-[#0D0D0D]/15 rounded text-xs font-semibold hover:bg-[#0D0D0D] hover:text-white"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(p)}
                          className="px-2.5 py-1.5 border border-[#0D0D0D]/15 rounded text-xs font-semibold hover:bg-[#F7F5F0]"
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(p)}
                          className="px-2.5 py-1.5 border border-[#0D0D0D]/15 rounded text-xs font-semibold hover:bg-[#F7F5F0]"
                        >
                          {p.status === "archived" ? "Unarchive" : "Archive"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          aria-label={`Delete ${p.name}`}
                          className="p-1.5 text-[#63615C] hover:text-[#D9381E]"
                        >
                          <Icons.Trash className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile / Tablet Product Cards */}
          <div className="lg:hidden divide-y divide-[#0D0D0D]/10">
            {filtered.map((p) => (
              <div key={p.id} className="p-4 flex gap-3.5">
                <input type="checkbox" aria-label={`Select ${p.name}`} checked={selectedProducts.includes(p.id)} onChange={() => toggleProductSelection(p.id)} className="mt-2" />
                <img
                  src={p.images[0] || undefined}
                  alt={p.name}
                  className="w-20 h-24 object-cover rounded-xl bg-neutral-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#63615C]">
                        {p.brand} · {p.sku}
                      </p>
                      <p className="font-display font-bold text-sm truncate">{p.name}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-display font-bold text-sm">{formatINR(p.salePrice)}</span>
                    <span className="text-[#63615C]">{p.stock} in stock</span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigate("/admin/products/edit", p.id)}
                      className="flex-1 py-2 bg-[#0D0D0D] text-white rounded-lg text-xs font-bold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchive(p)}
                      className="px-3 py-2 border border-[#0D0D0D]/20 rounded-lg text-xs font-bold"
                    >
                      {p.status === "archived" ? "Unarchive" : "Archive"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="px-3 py-2 border border-[#D9381E]/30 text-[#D9381E] rounded-lg text-xs font-bold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* Guided 5-Step Add / Edit Product Wizard */
function ProductFormView({ isEdit = false }) {
  const { routeParam, products, setProducts, brands, categories, navigate, notify } = useAdmin();
  const existing = isEdit ? products.find((p) => p.id === routeParam) : null;

  const [step, setStep] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageFiles, setImageFiles] = useState([]);
  const [colorImageFiles, setColorImageFiles] = useState({});
  const [draggingImages, setDraggingImages] = useState(false);
  const [colorChoice, setColorChoice] = useState("");
  const [customColorInput, setCustomColorInput] = useState("");
  const [colorImageError, setColorImageError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [savingStage, setSavingStage] = useState("");
  const [form, setForm] = useState(() => ({
    name: existing?.name || "",
    description: existing?.description || "",
    brand: existing?.brand || brands[0]?.name || "Nike",
    category: existing?.category || categories[0]?.name || "Streetwear",
    subcategory: existing?.subcategory || "",
    sku: existing?.sku || `TH-${Math.floor(1000 + Math.random() * 9000)}`,
    price: existing?.price || 2999,
    salePrice: existing?.salePrice || 2499,
    costPrice: existing?.costPrice || 1200,
    tax: existing?.tax || 12,
    stock: existing?.stock ?? 20,
    lowStockThreshold: existing?.lowStockThreshold ?? 5,
    sizes: existing?.sizes || ["S", "M", "L", "XL"],
    colors: existing?.colors || [],
    images: existing?.images || [],
    gender: existing?.gender || "Unisex",
    material: existing?.material || "100% Cotton",
    seoTitle: existing?.seoTitle || "",
    seoDescription: existing?.seoDescription || "",
    status: existing?.status || "published",
    featured: existing?.featured || false,
    trending: existing?.trending || false,
  }));

  const steps = [
    "1. Basic Info",
    "2. Pricing",
    "3. Inventory & Sizes",
    "4. Images",
    "5. Publish",
  ];

  const toggleSize = (s) => {
    setForm((prev) => ({
      ...prev,
      sizes: prev.sizes.includes(s) ? prev.sizes.filter((x) => x !== s) : [...prev.sizes, s],
    }));
  };

  const handleAddImage = () => {
    if (!imageUrlInput.trim()) return;
    setForm((prev) => ({ ...prev, images: [...prev.images, imageUrlInput.trim()] }));
    setImageUrlInput("");
  };

  const addImageFiles = (files) => {
    const accepted = Array.from(files || []).filter((file) => file.type.startsWith("image/"));
    if (accepted.length) setImageFiles((current) => [...current, ...accepted].slice(0, 8));
  };

  const missingColorPhoto = () => {
    const originalColors = new Set((existing?.colors || []).map((color) => color.toLowerCase()));
    return form.colors.find((color) =>
      !originalColors.has(color.toLowerCase()) && !colorImageFiles[color]?.file &&
      !existing?.imageRecords?.some((image) => image.color?.toLowerCase() === color.toLowerCase())
    );
  };

  const advanceToPublish = () => {
    const missing = missingColorPhoto();
    if (missing) {
      setColorImageError(`Upload a photo for ${missing} before continuing.`);
      notify(`A photo is required for the ${missing} color.`, "error");
      return;
    }
    setColorImageError("");
    setStep(4);
  };

  const addColor = (value) => {
    const color = value.trim();
    if (!color) return;
    setForm((prev) => ({ ...prev, colors: prev.colors.some((item) => item.toLowerCase() === color.toLowerCase()) ? prev.colors : [...prev.colors, color] }));
    setColorChoice("");
    setCustomColorInput("");
    setColorImageError("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    if (!form.name.trim()) {
      notify("Please enter a product name before publishing.", "error");
      setStep(0);
      return;
    }
    const duplicateSku = products.find(
      (p) => p.sku.toLowerCase() === form.sku.trim().toLowerCase() && p.id !== existing?.id
    );
    if (duplicateSku) {
      notify("This SKU already exists. Please choose a different SKU.", "error");
      setStep(0);
      return;
    }

    const colors = [...new Set(form.colors.map((color) => color.trim()).filter(Boolean))];
    const missingColorImage = missingColorPhoto();
    if (missingColorImage) {
      notify(`Add a product photo for the ${missingColorImage} color before saving.`, "error");
      setStep(3);
      return;
    }
    const keptImageCount = form.images.filter((image) => {
      const record = typeof image === "string" ? existing?.imageRecords?.find((item) => item.url === image) : image;
      if (!record?.color) return true;
      return colors.some((color) => color.toLowerCase() === record.color.toLowerCase()) &&
        !colorImageFiles[record.color]?.file;
    }).length;
    const colorUploadCount = Object.entries(colorImageFiles).filter(([color, entry]) => entry.file && colors.some((item) => item.toLowerCase() === color.toLowerCase())).length;
    const imageCount = keptImageCount + imageFiles.length + colorUploadCount;
    if (imageCount > 8) {
      notify("A product can have up to 8 photos total. Remove a photo before adding another.", "error");
      setStep(3);
      return;
    }
    const baseSku = form.sku.trim().toUpperCase();
    const variantColors = colors.length ? colors : ["Default"];
    const oldVariants = new Map((existing?.variants || []).map((variant) => [`${variant.size}|${variant.color}`, variant]));
    const variants = form.sizes.flatMap((size) => variantColors.map((color) => {
      const previous = oldVariants.get(`${size}|${color}`);
      return {
        sku: previous?.sku || `${baseSku}-${slugify(size).toUpperCase()}-${slugify(color).toUpperCase()}`.replace(/[^A-Z0-9-]/g, "").slice(0, 40),
        size, color, stock: previous?.stock ?? Math.max(0, Math.floor(Number(form.stock) / Math.max(1, form.sizes.length * variantColors.length))),
        lowStockThreshold: previous?.lowStockThreshold ?? Number(form.lowStockThreshold),
      };
    }));
    const payload = {
      ...form,
      slug: slugify(form.name),
      category: existing?.categoryId || categories.find((item) => item.name === form.category)?.id,
      brand: existing?.brandId || brands.find((item) => item.name === form.brand)?.id || null,
      price: Number(form.salePrice),
      compareAtPrice: Number(form.price) > Number(form.salePrice) ? Number(form.price) : null,
      images: [...(form.images || []).map((image) => {
        if (typeof image !== "string") return image;
        return existing?.imageRecords?.find((record) => record.url === image) || { url: image };
      }).filter((image) => {
        if (!image.color) return true;
        const colorStillSelected = colors.some((color) => color.toLowerCase() === image.color.toLowerCase());
        const replaced = Object.entries(colorImageFiles).some(([color, entry]) => entry.file && color.toLowerCase() === image.color.toLowerCase());
        return colorStillSelected && !replaced;
      })],
      status: form.status === "published" ? "active" : form.status,
      variants: variants.map((variant) => ({ ...variant, stock: Number(variant.stock || 0), lowStockThreshold: Number(variant.lowStockThreshold ?? form.lowStockThreshold) })),
      featured: Boolean(form.featured),
      tags: form.trending
        ? [...new Set([...(existing?.tags || []), "trending"])]
        : (existing?.tags || []).filter((tag) => tag !== "trending"),
    };

    setIsSaving(true);
    try {
      const colorUploads = Object.entries(colorImageFiles).filter(([color, entry]) =>
        entry.file && colors.some((item) => item.toLowerCase() === color.toLowerCase())
      );
      if (colorUploads.length) {
        setSavingStage(`Uploading ${colorUploads.length} color photo${colorUploads.length === 1 ? "" : "s"}…`);
        await Promise.all(colorUploads.map(async ([color, entry]) => {
          const uploaded = await adminService.uploadAssetImage(entry.file);
          entry.record = { ...uploaded.data, color, alt: `${form.name} in ${color}` };
        }));
      }
      payload.images.push(...Object.entries(colorImageFiles).filter(([color]) => colors.some((item) => item.toLowerCase() === color.toLowerCase())).map(([, entry]) => entry.record).filter(Boolean));
      setSavingStage(existing ? "Saving changes…" : "Creating product…");
      const result = existing
        ? await adminService.updateProduct(existing.id, payload)
        : await adminService.createProduct(payload);
      const savedId = result.data._id;
      let savedData = result.data;
      const baseProduct = mapAdminProduct(savedData);
      setProducts((prev) => existing
        ? prev.map((product) => product.id === existing.id ? baseProduct : product)
        : [baseProduct, ...prev]);
      if (imageFiles.length) {
        try {
          setSavingStage(`Uploading ${imageFiles.length} product photo${imageFiles.length === 1 ? "" : "s"}…`);
          const uploadResult = await adminService.uploadImages(savedId, imageFiles);
          savedData = { ...savedData, images: uploadResult.data.images };
        } catch (error) {
          notify(`Product saved, but image upload failed: ${error.message}`, "error");
          navigate("/admin/products");
          return;
        }
      }
      const savedProduct = mapAdminProduct(savedData);
      setProducts((prev) => existing
        ? prev.map((product) => product.id === existing.id ? savedProduct : product)
        : [savedProduct, ...prev.filter((product) => product.id !== savedProduct.id)]);
      notify(existing ? `"${payload.name}" updated successfully.` : `"${payload.name}" added to your Trendy Hubs store!`);
      navigate("/admin/products");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setIsSaving(false);
      setSavingStage("");
    }
  };

  return (
    <div className="max-w-4xl">
      <button
        type="button"
        onClick={() => navigate("/admin/products")}
        className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] uppercase text-[#63615C] hover:text-[#0D0D0D] mb-4"
      >
        <Icons.ArrowLeft className="w-4 h-4" />
        <span>Back to Products</span>
      </button>

      <PageHeader
        breadcrumb={isEdit ? "PRODUCTS / EDIT" : "PRODUCTS / ADD NEW"}
        title={isEdit ? `Edit ${existing?.name}` : "Add New Product"}
        subtitle="Follow the guided steps below. You can move back and forth anytime before publishing."
      />

      {/* Stepper */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-6">
        {steps.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => idx === 4 ? advanceToPublish() : setStep(idx)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
              step === idx
                ? "bg-[#0D0D0D] text-white border-[#0D0D0D]"
                : idx < step
                ? "bg-[#128C7E]/10 text-[#0F6E63] border-[#128C7E]/25"
                : "bg-white text-[#63615C] border-[#0D0D0D]/15"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={(e) => e.preventDefault()} className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 sm:p-8 space-y-6 animate-fadeIn">
        {step === 0 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display font-bold text-lg uppercase">Basic Information</h2>
              <p className="text-xs text-[#63615C]">Enter the product name, description, brand, and category.</p>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Nike Black Oversized Hoodie"
                className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                Product Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe fabric weight, fit, and styling details..."
                className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Brand</label>
                <select
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="w-full px-3.5 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3.5 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Gender</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full px-3.5 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                >
                  <option value="Men">Men</option>
                  <option value="Women">Women</option>
                  <option value="Unisex">Unisex</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                  SKU
                  <HelpTooltip text="SKU (Stock Keeping Unit) is a unique code you use to track this product in inventory and bulk uploads." />
                </label>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full px-3.5 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display font-bold text-lg uppercase">Pricing (₹ INR)</h2>
              <p className="text-xs text-[#63615C]">Set your regular MRP and customer-facing sale price.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Regular Price (₹)</label>
                <input
                  type="number"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Sale Price (₹)</label>
                <input
                  type="number"
                  value={form.salePrice}
                  onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                  className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Cost Price (₹)</label>
                <input
                  type="number"
                  value={form.costPrice}
                  onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                  className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="p-4 bg-[#F7F5F0] rounded-xl text-xs text-[#63615C] flex flex-wrap gap-6">
              <span>
                Customer Savings:{" "}
                <strong className="text-[#0D0D0D]">
                  {formatINR(Math.max(0, form.price - form.salePrice))}
                </strong>
              </span>
              <span>
                Estimated Margin:{" "}
                <strong className="text-[#128C7E]">
                  {formatINR(Math.max(0, form.salePrice - form.costPrice))}
                </strong>
              </span>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display font-bold text-lg uppercase">Inventory & Sizes</h2>
              <p className="text-xs text-[#63615C]">Tell us how many items are available and which sizes you offer.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                  Total Stock Quantity
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                  Low Stock Threshold
                  <HelpTooltip text="If you enter 5, Trendy Hubs will automatically alert you with a 'Low Stock' badge when 5 or fewer items remain." />
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                  className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2">
                Available Sizes
              </label>
              <div className="flex flex-wrap gap-2">
                {["XS", "S", "M", "L", "XL", "XXL", "7", "8", "9", "10"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSize(s)}
                    className={`px-4 py-2 rounded-lg text-xs font-bold border ${
                      form.sizes.includes(s)
                        ? "bg-[#0D0D0D] text-white border-[#0D0D0D]"
                        : "bg-white border-[#0D0D0D]/20"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Colors <span className="font-normal normal-case text-[#777]">(optional)</span></label>
              <select value={colorChoice} onChange={(e) => {
                const value = e.target.value;
                if (value === "__custom__") setColorChoice(value);
                else if (value) addColor(value);
              }} className="w-full sm:max-w-sm px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm focus:border-[#128C7E] focus:outline-none transition-colors">
                <option value="">Choose a color to add</option>
                {["White", "Black", "Grey", "Red", "Blue", "Green", "Beige", "Navy"].filter((color) => !form.colors.some((item) => item.toLowerCase() === color.toLowerCase())).map((color) => <option key={color} value={color}>{color}</option>)}
                <option value="__custom__">Custom color…</option>
              </select>
              {colorChoice === "__custom__" && <div className="mt-3 flex max-w-sm gap-2"><input value={customColorInput} onChange={(e) => setCustomColorInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addColor(customColorInput); } }} placeholder="Enter custom color name" className="min-w-0 flex-1 px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm focus:border-[#128C7E] focus:outline-none" /><button type="button" onClick={() => addColor(customColorInput)} className="px-4 py-2.5 bg-[#0D0D0D] text-white rounded-lg text-xs font-bold uppercase">Add</button></div>}
              {form.colors.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{form.colors.map((color) => <span key={color} className="inline-flex items-center gap-2 rounded-full border border-[#0D0D0D]/15 bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold">{color}<button type="button" aria-label={`Remove ${color}`} onClick={() => { setForm((prev) => ({ ...prev, colors: prev.colors.filter((item) => item !== color) })); setColorImageError(""); }} className="text-[#63615C] hover:text-[#D9381E]">×</button></span>)}</div>}
              <p className="mt-1.5 text-xs text-[#63615C]">Each selected color needs its own product photo in the next step.</p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display font-bold text-lg uppercase">Product Images</h2>
              <p className="text-xs text-[#63615C]">Add high-resolution editorial photos. The first image is your main storefront cover.</p>
            </div>
            {colorImageError && <p role="alert" className="rounded-lg border border-[#D9381E]/25 bg-[#D9381E]/5 px-4 py-3 text-sm text-[#B52E19]">{colorImageError}</p>}
            <div className="flex gap-2">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Paste image URL (https://...)"
                className="flex-1 px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
              />
              <button
                type="button"
                onClick={handleAddImage}
                className="px-5 py-2.5 bg-[#0D0D0D] text-white text-xs font-bold uppercase rounded-lg"
              >
                Add Image
              </button>
            </div>
            {form.colors.map((color) => {
              const currentImage = colorImageFiles[color];
              const savedImage = existing?.imageRecords?.find((image) => image.color?.toLowerCase() === color.toLowerCase());
              const isExistingColor = existing?.colors?.some((savedColor) => savedColor.toLowerCase() === color.toLowerCase());
              return <div key={color} className="grid grid-cols-[1fr_auto] items-center gap-4 p-3 rounded-xl border border-[#0D0D0D]/10 bg-[#F7F5F0]/40">
                <div><p className="text-xs font-bold uppercase tracking-wider">{color} product photo {!isExistingColor && <span className="text-[#D9381E]">*</span>}</p><p className="mt-1 text-xs text-[#63615C]">{isExistingColor ? "Existing color photos stay in place. Upload only if you want to replace one." : `Required for the new ${color} color.`}</p></div>
                <label className="relative cursor-pointer overflow-hidden rounded-lg border border-dashed border-[#0D0D0D]/30 bg-white px-3 py-2 text-xs font-semibold hover:border-[#128C7E] transition-colors">
                  {currentImage?.file ? currentImage.file.name : savedImage ? "Replace photo" : isExistingColor ? "Optional replacement" : "Choose photo"}
                  <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) { setColorImageFiles((prev) => ({ ...prev, [color]: { file, preview: URL.createObjectURL(file) } })); setColorImageError(""); }
                    e.target.value = "";
                  }} />
                </label>
                {(currentImage?.preview || savedImage?.url) && <img src={currentImage?.preview || savedImage.url} alt={`${color} preview`} className="col-span-2 h-28 w-24 rounded-lg object-cover border border-[#0D0D0D]/10" />}
              </div>;
            })}
            <div onDragOver={(e) => { e.preventDefault(); setDraggingImages(true); }} onDragLeave={() => setDraggingImages(false)} onDrop={(e) => { e.preventDefault(); setDraggingImages(false); addImageFiles(e.dataTransfer.files); }} className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 ${draggingImages ? "border-[#128C7E] bg-[#128C7E]/5 scale-[1.01]" : "border-[#0D0D0D]/20 bg-[#F7F5F0]/40 hover:border-[#0D0D0D]/40"}`}>
              <Icons.Upload className="w-6 h-6 mx-auto mb-2 text-[#63615C]" />
              <p className="text-sm font-semibold">Drop product images here</p>
              <p className="text-xs text-[#63615C] mt-1">or <label className="underline cursor-pointer font-semibold">browse files<input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addImageFiles(e.target.files); e.target.value = ""; }} /></label> · up to 8 total</p>
            </div>
            {imageFiles.length > 0 && <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{imageFiles.map((file, idx) => <div key={`${file.name}-${idx}`} className="relative group overflow-hidden rounded-xl border border-[#0D0D0D]/10 animate-fadeIn"><img src={URL.createObjectURL(file)} alt={file.name} className="w-full aspect-[3/4] object-cover" /><button type="button" onClick={() => setImageFiles((current) => current.filter((_, i) => i !== idx))} aria-label={`Remove ${file.name}`} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 text-[#D9381E] shadow flex items-center justify-center"><Icons.Trash className="w-3.5 h-3.5" /></button></div>)}</div>}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {form.images.map((img, idx) => (
                <div key={idx} className="relative group rounded-xl overflow-hidden border border-[#0D0D0D]/15">
                  <img src={img} alt="" className="w-full aspect-[3/4] object-cover" />
                  {idx === 0 && (
                    <span className="absolute top-2 left-2 bg-[#0D0D0D] text-white text-[9px] font-bold uppercase px-2 py-0.5 rounded">
                      Primary
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      const record = existing?.imageRecords?.[idx];
                      try {
                        if (record?.publicId) await adminService.deleteImage(existing.id, record.publicId);
                        setForm((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== idx) }));
                      } catch (error) { notify(error.message, "error"); }
                    }}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 text-[#D9381E] flex items-center justify-center"
                  >
                    <Icons.Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display font-bold text-lg uppercase">Visibility & Publish</h2>
              <p className="text-xs text-[#63615C]">Choose whether to publish immediately or save as a draft.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Product Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-4 py-3 border border-[#0D0D0D]/20 rounded-lg text-sm"
                >
                  <option value="published">Published (Live on Store)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="flex items-center gap-6 pt-6">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  />
                  Featured Drop
                </label>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.trending}
                    onChange={(e) => setForm({ ...form, trending: e.target.checked })}
                  />
                  Trending Now
                </label>
              </div>
            </div>

            {/* Progressive Complexity: Optional Advanced SEO */}
            <div className="pt-4 border-t border-[#0D0D0D]/10">
              <button
                type="button"
                onClick={() => setShowAdvanced((s) => !s)}
                className="text-xs font-bold tracking-[0.16em] uppercase text-[#63615C] hover:text-[#0D0D0D]"
              >
                {showAdvanced ? "Hide Advanced Options ▲" : "Advanced Options (SEO & Material) ▼"}
              </button>
              {showAdvanced && (
                <div className="mt-4 space-y-4">
                  <input
                    type="text"
                    value={form.seoTitle}
                    onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                    placeholder="SEO Title (optional)"
                    className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                    placeholder="Fabric / Material"
                    className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-6 border-t border-[#0D0D0D]/10 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-xs font-bold uppercase disabled:opacity-35"
          >
            Previous
          </button>

          {step < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => step === 3 ? advanceToPublish() : setStep((s) => Math.min(steps.length - 1, s + 1))}
              className="px-6 py-2.5 bg-[#0D0D0D] text-white rounded-lg text-xs font-bold uppercase tracking-wider"
            >
              Next Step
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-[#128C7E] text-white rounded-lg text-xs font-bold uppercase tracking-[0.18em] disabled:opacity-70 disabled:cursor-wait"
            >
              {isSaving && <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white/35 border-t-white animate-spin" />}
              {isSaving ? savingStage || "Saving…" : isEdit ? "Save Changes" : "Publish Product"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

/* Bulk CSV / Excel Upload + Row-Level Validation + Bulk Image Mapper */
function BulkImportView() {
  const { products, setProducts, categories, brands, navigate, notify, confirm } = useAdmin();
  const [tab, setTab] = useState("csv");
  const [parsedRows, setParsedRows] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [dragging, setDragging] = useState(false);
  const [draggingPhotos, setDraggingPhotos] = useState(false);
  const fileRef = useRef(null);
  const imageRef = useRef(null);
  const imagePreviews = useMemo(() => imageFiles.map((file) => ({ file, url: URL.createObjectURL(file) })), [imageFiles]);
  useEffect(() => () => imagePreviews.forEach((preview) => URL.revokeObjectURL(preview.url)), [imagePreviews]);

  const recordsToRows = (records) => {
    if (records.length < 2) throw new Error("Add a header row and at least one product row.");
    const headers = records[0].map((header, index) => (index ? String(header ?? "") : String(header ?? "").replace(/^\uFEFF/, "")).trim().toLowerCase().replace(/[\s-]+/g, "_"));
    if (headers.some((header) => !header)) throw new Error("Every column needs a header.");
    return records.slice(1)
      .filter((values) => values.some((value) => String(value ?? "").trim()))
      .map((values) => Object.fromEntries(headers.map((header, index) => [header, String(values[index] ?? "").trim()])));
  };

  const parseDelimited = (text, delimiter) => {
    const records = [];
    let record = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (char === '"') {
        if (quoted && text[i + 1] === '"') { cell += '"'; i += 1; }
        else quoted = !quoted;
      } else if (char === delimiter && !quoted) { record.push(cell); cell = ""; }
      else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && text[i + 1] === "\n") i += 1;
        record.push(cell); if (record.some((value) => value.trim())) records.push(record);
        record = []; cell = "";
      } else cell += char;
    }
    record.push(cell); if (record.some((value) => value.trim())) records.push(record);
    if (quoted) throw new Error("The file has an unclosed quote. Check the CSV formatting.");
    return recordsToRows(records);
  };

  const validateRows = (rawRows) => {
    const usedSkus = new Set(products.flatMap((p) => [p.sku, ...(p.variants || []).map((v) => v.sku)]).filter(Boolean).map((sku) => sku.toUpperCase()));
    const usedSlugs = new Set(products.map((product) => slugify(product.name)));
    return rawRows.map((row, idx) => {
      const errors = [];
      const sku = String(row.sku || "").trim().toUpperCase();
      const category = categories.find((item) => item.name.toLowerCase() === String(row.category || "").trim().toLowerCase());
      const brandName = String(row.brand || "").trim();
      const brand = brandName ? brands.find((item) => item.name.toLowerCase() === brandName.toLowerCase()) : null;
      const price = Number(row.price);
      const stock = row.stock === "" || row.stock == null ? 0 : Number(row.stock);
      const sizes = String(row.sizes || "One Size").split("|").map((value) => value.trim()).filter(Boolean);
      const colors = String(row.colors || "").split("|").map((value) => value.trim()).filter(Boolean);
      if (!row.name?.trim()) errors.push("Product name is required");
      const productSlug = slugify(row.name);
      if (productSlug && usedSlugs.has(productSlug)) errors.push("Product name conflicts with an existing row or product (product slugs must be unique)");
      if (productSlug) usedSlugs.add(productSlug);
      if (!sku) errors.push("SKU is required");
      else if (!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(sku)) errors.push("SKU must be 2–40 letters, numbers, dashes or underscores");
      else if (usedSkus.has(sku)) errors.push("SKU already exists or is repeated in this file");
      if (sku) usedSkus.add(sku);
      if (!Number.isFinite(price) || price <= 0) errors.push("Price must be greater than zero");
      if (!Number.isInteger(stock) || stock < 0) errors.push("Stock must be a non-negative whole number");
      if (!category) errors.push(`Category not found: ${row.category || "(empty)"}`);
      else if (category.active === false) errors.push(`Category is inactive: ${category.name}`);
      if (brandName && !brand) errors.push(`Brand not found: ${brandName}`);
      else if (brandName && brand?.active === false) errors.push(`Brand is inactive: ${brand.name}`);
      if (!sizes.length) errors.push("Add at least one size");
      if (row.compareatprice && (!Number.isFinite(Number(row.compareatprice)) || Number(row.compareatprice) < price)) errors.push("Compare at price must be greater than or equal to price");
      if (row.gender && !["men", "women", "unisex"].includes(row.gender.toLowerCase())) errors.push("Gender must be Men, Women or Unisex");
      const variantColors = colors.length ? colors : ["Default"];
      const variantSkus = sizes.flatMap((size) => variantColors.map((color) => `${sku}-${slugify(size).toUpperCase()}-${slugify(color).toUpperCase()}`.replace(/[^A-Z0-9-]/g, "").slice(0, 40)));
      if (new Set(sizes.map((size) => size.toLowerCase())).size !== sizes.length) errors.push("Sizes must not be repeated");
      if (new Set(colors.map((color) => color.toLowerCase())).size !== colors.length) errors.push("Colors must not be repeated");
      if (new Set(variantSkus).size !== variantSkus.length || variantSkus.some((variantSku) => usedSkus.has(variantSku))) errors.push("Generated size/color SKU conflicts with an existing product or another row");
      variantSkus.forEach((variantSku) => usedSkus.add(variantSku));
      const imageRecords = String(row.imageurls || row.image_url || "").split("|").map((entry) => {
        const separator = entry.indexOf("::");
        return separator >= 0 ? { color: entry.slice(0, separator).trim(), url: entry.slice(separator + 2).trim() } : { color: "", url: entry.trim() };
      }).filter((image) => image.url);
      imageRecords.forEach(({ url, color }) => {
        try { if (!["http:", "https:"].includes(new URL(url).protocol)) throw new Error(); }
        catch { errors.push(`Invalid image URL: ${url}`); }
        if (color && !colors.some((item) => item.toLowerCase() === color.toLowerCase())) errors.push(`Image URL has a color not listed in colors: ${color}`);
      });
      return { ...row, name: row.name?.trim() || "", sku, price, stock, sizes, colors, imageRecords, categoryId: category?.id, brandId: brand?.id || null, gender: ["men", "women", "unisex"].includes(String(row.gender || "").toLowerCase()) ? String(row.gender || "Unisex").replace(/^./, (letter) => letter.toUpperCase()) : "Unisex", rowNum: idx + 2, errors, valid: errors.length === 0, state: "ready" };
    });
  };

  const readImportFile = async (file) => {
    if (!file) return;
    if (!/\.(csv|tsv|txt|xlsx)$/i.test(file.name)) { notify("Choose a CSV, TSV, or Excel workbook (.xlsx) file.", "error"); return; }
    try {
      const lowerName = file.name.toLowerCase();
      let rows;
      if (lowerName.endsWith(".xlsx")) {
        const XLSX = await import("xlsx");
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellFormula: false, cellHTML: false });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        if (!firstSheet) throw new Error("The Excel workbook does not contain a worksheet.");
        rows = recordsToRows(XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "", raw: true, blankrows: false }));
      } else {
        const text = await file.text();
        const delimiter = lowerName.endsWith(".tsv") ? "\t" : ",";
        rows = parseDelimited(text, delimiter);
      }
      setParsedRows(validateRows(rows));
      notify(`Reviewed ${rows.length} product rows. Fix flagged rows before importing.`, "success");
    } catch (error) { notify(error.message || "Could not read the import file.", "error"); }
  };

  const getImportTemplateRows = () => ([
      {
        name: "Sample Black Hoodie", description: "Heavyweight fleece", brand: "Nike", category: "Streetwear",
        gender: "Unisex", sku: "TH-NK-HD-101", price: 2999, compareAtPrice: 3499, stock: 25,
        sizes: "S|M|L|XL", colors: "", imageUrls: "", status: "active",
      },
    ]);
  const handleDownloadTemplate = async (format) => {
    if (format === "xlsx") {
      try {
        await downloadXlsx("trendy-hubs-import-template.xlsx", getImportTemplateRows());
        notify("Downloaded Excel import template.");
      } catch (error) {
        notify(error.message || "Could not create the Excel template.", "error");
      }
    } else {
      downloadCSV("trendy-hubs-import-template.csv", getImportTemplateRows());
      notify("Downloaded CSV import template.");
    }
  };

  const imageMatches = (row) => imageFiles.filter((file) => {
    const filename = file.name.replace(/\.[^.]+$/, "").toLowerCase();
    const baseSku = row.sku.toLowerCase();
    return filename === baseSku || filename.startsWith(`${baseSku}_`) || filename.startsWith(`${baseSku}-`);
  });
  const mappedColorForFile = (file, row) => {
    const suffix = file.name.replace(/\.[^.]+$/, "").slice(row.sku.length).replace(/^[-_]/, "").toLowerCase();
    return row.colors.find((color) => suffix.startsWith(color.toLowerCase())) || "";
  };
  const getImageIssues = (row) => {
    const matchedFiles = imageMatches(row);
    const issues = [];
    if (row.colors.some((color) => !row.imageRecords.some((image) => image.color.toLowerCase() === color.toLowerCase()) && !matchedFiles.some((file) => mappedColorForFile(file, row).toLowerCase() === color.toLowerCase()))) {
      const missing = row.colors.filter((color) => !row.imageRecords.some((image) => image.color.toLowerCase() === color.toLowerCase()) && !matchedFiles.some((file) => mappedColorForFile(file, row).toLowerCase() === color.toLowerCase()));
      issues.push(`Missing color photo${missing.length > 1 ? "s" : ""}: ${missing.join(", ")} (name files SKU-Color.jpg)`);
    }
    if (row.imageRecords.length + matchedFiles.length > 8) issues.push("Product image limit is 8 total");
    if (matchedFiles.some((file) => file.size > 5 * 1024 * 1024)) issues.push("Each uploaded photo must be 5 MB or smaller");
    if (matchedFiles.some((file) => !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type))) issues.push("Use JPG, PNG, WEBP or AVIF photos");
    return issues;
  };
  const validRows = parsedRows.filter((row) => row.valid && !["imported", "created"].includes(row.state) && getImageIssues(row).length === 0);
  const errorRows = parsedRows.filter((row) => ["failed", "created"].includes(row.state) || !row.valid || getImageIssues(row).length > 0);

  const runImport = async () => {
    setImporting(true); setProgress({ done: 0, total: validRows.length });
    let succeeded = 0; const failures = [];
    for (const row of validRows) {
      let createdProductId = null;
      try {
        const variantColors = row.colors.length ? row.colors : ["Default"];
        const variantCount = row.sizes.length * variantColors.length;
        let distributedStock = 0;
        const variants = row.sizes.flatMap((size) => variantColors.map((color) => {
          const variantStock = distributedStock === 0 ? row.stock - Math.floor(row.stock / variantCount) * (variantCount - 1) : Math.floor(row.stock / variantCount);
          distributedStock += 1;
          return {
          sku: `${row.sku}-${slugify(size).toUpperCase()}-${slugify(color).toUpperCase()}`.replace(/[^A-Z0-9-]/g, "").slice(0, 40),
          size, color, stock: variantStock, lowStockThreshold: 5,
          };
        }));
        const imageRecords = row.imageRecords.map((image) => ({ ...image, alt: `${row.name}${image.color ? ` in ${image.color}` : ""}` }));
        const payload = {
          name: row.name, slug: slugify(row.name), description: row.description || "", category: row.categoryId, brand: row.brandId,
          gender: row.gender, price: row.price, compareAtPrice: row.compareatprice ? Number(row.compareatprice) : null,
          variants, images: imageRecords, featured: String(row.featured || "").toLowerCase() === "true",
          status: ["draft", "archived"].includes(String(row.status || "active").toLowerCase()) ? String(row.status).toLowerCase() : "active",
          tags: String(row.tags || "").split("|").map((tag) => tag.trim()).filter(Boolean),
        };
        const created = await adminService.createProduct(payload);
        let product = created.data;
        createdProductId = product._id || product.id;
        const createdMapped = mapAdminProduct(product);
        setProducts((previous) => [createdMapped, ...previous]);
        const files = imageMatches(row);
        if (files.length) {
          const imageColors = files.map((file) => mappedColorForFile(file, row));
          const uploadResult = await adminService.uploadImages(product._id || product.id, files, imageColors);
          product = { ...product, images: uploadResult.data.images };
        }
        const mapped = mapAdminProduct(product);
        setProducts((previous) => previous.map((item) => item.id === mapped.id ? mapped : item));
        succeeded += 1;
        setParsedRows((previous) => previous.map((item) => item.rowNum === row.rowNum ? { ...item, state: "imported" } : item));
      } catch (error) {
        let rolledBack = !createdProductId;
        if (createdProductId) {
          try {
            await adminService.deleteProduct(createdProductId);
            setProducts((previous) => previous.filter((product) => product.id !== createdProductId));
            rolledBack = true;
          } catch { rolledBack = false; }
        }
        const detail = rolledBack ? error.message : `Product was created, but follow-up image work failed. Edit it from Products. ${error.message}`;
        failures.push(`Row ${row.rowNum} (${row.name}): ${detail}`);
        setParsedRows((previous) => previous.map((item) => item.rowNum === row.rowNum ? { ...item, state: rolledBack ? "failed" : "created", errors: [...item.errors, detail] } : item));
      }
      setProgress((previous) => ({ ...previous, done: previous.done + 1 }));
    }
    setImporting(false);
    notify(`${succeeded} product${succeeded === 1 ? "" : "s"} imported${failures.length ? `; ${failures.length} failed` : " successfully"}.`, failures.length ? "warning" : "success");
    if (failures.length) downloadCSV("trendy-hubs-import-failures.csv", failures.map((message) => ({ error: message })));
  };

  const handleConfirmImport = () => {
    if (!validRows.length || importing) return;
    confirm({
      title: "Import products?",
      message: `This will create ${validRows.length} product${validRows.length === 1 ? "" : "s"} in your live catalog${errorRows.length ? `; ${errorRows.length} invalid row${errorRows.length === 1 ? " will" : "s will"} be skipped` : ""}. This action writes to the database.`,
      confirmLabel: `Import ${validRows.length} Products`, destructive: false, onConfirm: runImport,
    });
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate("/admin/products")}
        className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] uppercase text-[#63615C] hover:text-[#0D0D0D] mb-4"
      >
        <Icons.ArrowLeft className="w-4 h-4" />
        <span>Back to Products</span>
      </button>

      <PageHeader
        breadcrumb="PRODUCTS / BULK UPLOAD"
        title="Upload Products"
        subtitle="Import CSV, tab-separated, or Excel (.xlsx) files. Review validation and image matches before confirming."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleDownloadTemplate("csv")} className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#0D0D0D]/20 text-xs font-bold uppercase rounded-lg">
              <Icons.Download className="w-4 h-4" /><span>CSV Template</span>
            </button>
            <button type="button" onClick={() => handleDownloadTemplate("xlsx")} className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#0D0D0D]/20 text-xs font-bold uppercase rounded-lg">
              <Icons.Download className="w-4 h-4" /><span>XLSX Template</span>
            </button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          type="button"
          onClick={() => setTab("csv")}
          className={`px-4 py-2 rounded-lg text-xs font-bold uppercase ${
            tab === "csv" ? "bg-[#0D0D0D] text-white" : "bg-white border border-[#0D0D0D]/15"
          }`}
        >
          1. Product File
        </button>
        <button
          type="button"
          onClick={() => setTab("images")}
          className={`px-4 py-2 rounded-lg text-xs font-bold uppercase ${
            tab === "images" ? "bg-[#0D0D0D] text-white" : "bg-white border border-[#0D0D0D]/15"
          }`}
        >
          2. Bulk Image Mapping
        </button>
      </div>

      {tab === "csv" ? (
        <div className="space-y-6">
          <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); const file = event.dataTransfer.files?.[0]; if (file) readImportFile(file); }} className={`bg-white border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-200 ${dragging ? "border-[#128C7E] bg-[#128C7E]/5 scale-[1.005]" : "border-[#0D0D0D]/20"}`}>
            <Icons.Upload className="w-8 h-8 mx-auto text-[#0D0D0D]/50 mb-3" />
            <p className="font-display font-bold text-lg">Drop a CSV, TSV, or XLSX product file here</p>
            <p className="text-xs text-[#63615C] mt-1">
              Upload either a delimited text file or an Excel workbook. Use a template for the supported columns and examples.
            </p>
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(event) => { readImportFile(event.target.files?.[0]); event.target.value = ""; }} />
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => fileRef.current?.click()} className="px-6 py-3 border border-[#0D0D0D]/20 bg-white text-xs font-bold tracking-[0.16em] uppercase rounded-lg hover:-translate-y-0.5 transition-transform">Choose Product File</button>
              <button
                type="button"
                onClick={() => imageRef.current?.click()}
                className="px-6 py-3 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.16em] uppercase rounded-lg hover:-translate-y-0.5 transition-transform"
              >
                Add Product Photos ({imageFiles.length})
              </button>
              <input ref={imageRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="hidden" onChange={(event) => setImageFiles((previous) => [...previous, ...Array.from(event.target.files || [])])} />
            </div>
            <p className="text-[11px] text-[#63615C] mt-3">Photo names must start with the product SKU, e.g. <code>TH-NK-HD-101.jpg</code> or <code>TH-NK-HD-101-Black.jpg</code>. Every listed color needs a matching color photo. Up to 8 photos per product.</p>
          </div>

          <div onDragOver={(event) => { event.preventDefault(); setDraggingPhotos(true); }} onDragLeave={() => setDraggingPhotos(false)} onDrop={(event) => { event.preventDefault(); setDraggingPhotos(false); setImageFiles((previous) => [...previous, ...Array.from(event.dataTransfer.files || []).filter((file) => file.type.startsWith("image/"))]); }} className={`rounded-2xl border-2 border-dashed p-5 text-center transition-all duration-200 ${draggingPhotos ? "border-[#128C7E] bg-[#128C7E]/5" : "border-[#0D0D0D]/15 bg-white"}`}>
            <p className="text-sm font-semibold">Drop product photos here</p><p className="text-xs text-[#63615C] mt-1">Images are matched to SKU and color from the filename.</p>
            {imagePreviews.length > 0 && <div className="mt-4 flex flex-wrap justify-center gap-3">{imagePreviews.map(({ file, url }, index) => <div key={`${file.name}-${index}`} className="group relative w-24 text-left"><img src={url} alt={file.name} className="h-24 w-24 rounded-lg object-cover bg-[#F7F5F0]" /><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setImageFiles((previous) => previous.filter((_, fileIndex) => fileIndex !== index))} className="absolute -right-2 -top-2 rounded-full bg-[#0D0D0D] px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">×</button><p className="mt-1 truncate text-[10px]" title={file.name}>{file.name}</p></div>)}</div>}
          </div>

          {parsedRows.length > 0 && (
            <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span className="font-bold">{parsedRows.length} products detected</span>
                  <span className="text-[#128C7E] font-bold">✓ {validRows.length} valid</span>
                  <span className="text-[#D9381E] font-bold">⚠ {errorRows.length} errors</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {errorRows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        downloadCSV(
                          "trendy-hubs-import-errors.csv",
                          errorRows.map((r) => ({
                            row: r.rowNum,
                            name: r.name,
                            sku: r.sku,
                            errors: [...r.errors, ...getImageIssues(r)].join("; "),
                          }))
                        );
                        notify("Downloaded error report CSV.");
                      }}
                      className="px-4 py-2 border border-[#D9381E]/30 text-[#D9381E] text-xs font-bold uppercase rounded-lg"
                    >
                      Download Error Report
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={importing || validRows.length === 0}
                    onClick={handleConfirmImport}
                    className="px-5 py-2 bg-[#128C7E] text-white text-xs font-bold uppercase rounded-lg disabled:opacity-40 transition-all hover:-translate-y-0.5"
                  >
                    {importing ? `Importing ${progress.done}/${progress.total}…` : `Import ${validRows.length} Valid Products`}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#0D0D0D]/10 border border-[#0D0D0D]/10 rounded-xl overflow-hidden">
                {parsedRows.map((r) => (
                  <div
                    key={r.rowNum}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors duration-300 animate-slideUp ${r.state === "imported" ? "bg-emerald-50" : !r.valid || r.state === "failed" ? "bg-[#D9381E]/5" : "bg-white"}`}
                  >
                    <div>
                      <p className="text-xs font-bold">
                        Row {r.rowNum}: {r.name || "Unnamed product"} <span className="font-mono text-[#63615C]">({r.sku || "No SKU"})</span>
                        <span className="ml-2 text-[#63615C]">{imageMatches(r).length ? `· ${imageMatches(r).length} photo${imageMatches(r).length === 1 ? "" : "s"} matched` : "· no file photos"}</span>
                      </p>
                      {(!r.valid || ["failed", "created"].includes(r.state) || getImageIssues(r).length > 0) && (
                        <p className="text-xs text-[#D9381E] mt-0.5 font-medium">
                          Issues: {[...r.errors, ...getImageIssues(r)].join(" · ")}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={r.state === "imported" ? "Imported" : r.state === "created" ? "Created — Review Images" : r.state === "failed" ? "Failed" : !r.valid ? "Rejected" : getImageIssues(r).length ? "Needs Photos" : "Ready"} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-8 text-center">
          <p className="font-display font-bold text-lg uppercase">Bulk Image Auto-Mapper</p>
          <p className="text-xs text-[#63615C] mt-1 max-w-xl mx-auto">Upload photos with your product file in the Product File tab. The importer matches names that start with a SKU (such as <code className="font-mono">TH-NK-TEE-001.jpg</code>) and optionally a color suffix (<code className="font-mono">TH-NK-TEE-001-Black.jpg</code>). Map URLs in <code>imageUrls</code> with pipe separators; add a color prefix as <code>Black::https://…</code> when the image belongs to a color. Every listed color needs at least one mapped image.</p>
          <div className="mt-6 grid sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-left">{["SKU.jpg — general product photo", "SKU-Black.jpg — photo associated with Black", "SKU-Black-back.jpg — another Black angle"].map((example) => <div key={example} className="rounded-xl border border-[#0D0D0D]/10 bg-[#F7F5F0] p-4 text-xs font-mono">{example}</div>)}</div>
          <button type="button" onClick={() => setTab("csv")} className="mt-6 px-6 py-3 bg-[#0D0D0D] text-white text-xs font-bold uppercase tracking-wider rounded-lg">Review photo matches</button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   13. CATEGORIES, BRANDS & INVENTORY MANAGEMENT
   ============================================================================ */

function CategoriesView() {
  const { categories, setCategories, notify, confirm } = useAdmin();
  const [name, setName] = useState("");
  const [subs, setSubs] = useState("");

  const addCategory = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const result = await adminService.createCategory({ name: name.trim(), subcategories: subs.split(",").map((s) => s.trim()).filter(Boolean), sortOrder: categories.length });
      setCategories((prev) => [...prev, mapCatalogEntry(result.data)]);
      setName(""); setSubs(""); notify(`Category "${name}" added.`);
    } catch (error) { notify(error.message, "error"); }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="CATALOG / CATEGORIES"
        title="Categories"
        subtitle="Organize your storefront navigation and reorder how collections appear."
      />

      <form
        onSubmit={addCategory}
        className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-5 mb-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-5">
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
            Category Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Footwear"
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <div className="md:col-span-5">
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
            Subcategories (comma separated)
          </label>
          <input
            type="text"
            value={subs}
            onChange={(e) => setSubs(e.target.value)}
            placeholder="e.g., Sneakers, Boots, Slides"
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full py-2.5 bg-[#0D0D0D] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
          >
            + Add Category
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {categories.map((cat, idx) => (
          <div
            key={cat.id}
            className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all duration-200 hover:border-[#0D0D0D]/20"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-[#F7F5F0] flex items-center justify-center text-[#777]" aria-hidden="true"><Icons.Categories className="w-5 h-5" /></div>
              <div>
                <p className="font-display font-bold text-base">{cat.name}</p>
                <p className="text-xs text-[#63615C]">
                  {cat.subcategories.length ? cat.subcategories.join(" · ") : "No subcategories"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
              onClick={async () => {
                const target = idx - 1;
                if (target < 0) return;
                try {
                  await Promise.all([adminService.updateCategory(cat.id, { sortOrder: target }), adminService.updateCategory(categories[target].id, { sortOrder: idx })]);
                  const next = [...categories]; [next[idx], next[target]] = [next[target], next[idx]]; setCategories(next);
                } catch (error) { notify(error.message, "error"); }
              }}
                className="px-2.5 py-1.5 border border-[#0D0D0D]/15 rounded text-xs font-bold"
              >
                ↑
              </button>
              <button
                type="button"
              onClick={async () => {
                const target = idx + 1;
                if (target >= categories.length) return;
                try {
                  await Promise.all([adminService.updateCategory(cat.id, { sortOrder: target }), adminService.updateCategory(categories[target].id, { sortOrder: idx })]);
                  const next = [...categories]; [next[idx], next[target]] = [next[target], next[idx]]; setCategories(next);
                } catch (error) { notify(error.message, "error"); }
              }}
                className="px-2.5 py-1.5 border border-[#0D0D0D]/15 rounded text-xs font-bold"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={async () => {
                  try { const result = await adminService.updateCategory(cat.id, { isActive: !cat.active }); setCategories((prev) => prev.map((c) => c.id === cat.id ? mapCatalogEntry(result.data) : c)); }
                  catch (error) { notify(error.message, "error"); }
                }}
                className="px-3 py-1.5 border border-[#0D0D0D]/15 rounded text-xs font-bold"
              >
                {cat.active ? "Active" : "Hidden"}
              </button>
              <button
                type="button"
                onClick={() =>
                  confirm({
                    title: `Delete "${cat.name}"?`,
                    message: "This category will be removed from navigation.",
                    confirmLabel: "Delete Category",
                    onConfirm: async () => {
                      try { const result = await adminService.deactivateCategory(cat.id); setCategories((prev) => prev.map((c) => c.id === cat.id ? mapCatalogEntry(result.data) : c)); notify(`Category "${cat.name}" deactivated.`); }
                      catch (error) { notify(error.message, "error"); }
                    },
                  })
                }
                className="p-2 text-[#63615C] hover:text-[#D9381E]"
              >
                <Icons.Trash className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function BrandsView() {
  const { brands, setBrands, products, notify, confirm } = useAdmin();
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const [desc, setDesc] = useState("");
  const [brandImage, setBrandImage] = useState({ url: "", publicId: "", alt: "" });

  const addBrand = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const result = await adminService.createBrand({ name: name.trim(), origin: origin.trim(), description: desc.trim(), logo: brandImage });
      setBrands((prev) => [mapCatalogEntry(result.data), ...prev]);
      setName(""); setOrigin(""); setDesc(""); setBrandImage({ url: "", publicId: "", alt: "" }); notify(`Brand "${name}" added.`);
    } catch (error) { notify(error.message, "error"); }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="CATALOG / BRANDS"
        title="Brands"
        subtitle="Manage partner labels featured across the Trendy Hubs marquee and brand showcase."
      />

      <form
        onSubmit={addBrand}
        className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-5 mb-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3">
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">Brand Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., New Balance"
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">Origin</label>
          <input
            type="text"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="Boston, USA"
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">Short Description</label>
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Heritage runners & lifestyle..."
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <div className="md:col-span-10">
          <ImageUploadField key={brandImage.url} label="Brand image (optional)" value={brandImage} onChange={setBrandImage} compact />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full py-2.5 bg-[#0D0D0D] text-white text-xs font-bold uppercase rounded-lg"
          >
            + Add Brand
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {brands.map((b) => {
          const count = products.filter((p) => p.brand === b.name).length;
          return (
            <div
              key={b.id}
              className="bg-white border border-[#0D0D0D]/10 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="h-36 bg-neutral-100 relative overflow-hidden">
                {b.logo ? <img src={b.logo} alt={b.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-[10px] font-bold tracking-widest text-[#777]">BRAND IMAGE</div>}
                <div className="absolute top-3 right-3">
                  <StatusBadge status={b.active ? "Active" : "Inactive"} />
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C]">
                    {b.origin} · {count} product(s)
                  </p>
                  <h3 className="font-display font-extrabold text-xl uppercase mt-1">{b.name}</h3>
                  <p className="text-xs text-[#63615C] mt-1.5">{b.description}</p>
                  <div className="mt-4">
                    <ImageUploadField
                      key={b.imageAsset?.url || ""}
                      label="Brand image"
                      compact
                      value={b.imageAsset}
                      onChange={async (image) => {
                        try {
                          const result = await adminService.updateBrand(b.id, { logo: image });
                          setBrands((prev) => prev.map((item) => item.id === b.id ? mapCatalogEntry(result.data) : item));
                          notify(`Image updated for ${b.name}.`);
                        } catch (error) { notify(error.message, "error"); }
                      }}
                    />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[#0D0D0D]/10 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={async () => {
                      try { const result = await adminService.updateBrand(b.id, { isActive: !b.active }); setBrands((prev) => prev.map((x) => x.id === b.id ? mapCatalogEntry(result.data) : x)); }
                      catch (error) { notify(error.message, "error"); }
                    }}
                    className="text-xs font-bold uppercase tracking-wider text-[#0D0D0D]"
                  >
                    {b.active ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      confirm({
                        title: `Delete ${b.name}?`,
                        message: "This permanently deletes the brand, removes it from the brand directory, and clears its brand assignment from linked products.",
                        confirmLabel: "Delete Brand",
                        onConfirm: async () => {
                          try { await adminService.deleteBrand(b.id); setBrands((prev) => prev.filter((x) => x.id !== b.id)); notify(`Brand "${b.name}" deleted.`); }
                          catch (error) { notify(error.message, "error"); }
                        },
                      })
                    }
                    className="text-xs font-bold text-[#D9381E]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function InventoryView() {
  const { products, setProducts, inventoryLog, setInventoryLog, notify } = useAdmin();
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const rows = products.flatMap((product) => {
    const variants = Array.isArray(product.variants) && product.variants.length
      ? product.variants
      : [{ size: product.sizes?.[0] || "One Size", color: product.colors?.[0] || "Default", stock: Number(product.stock || 0), sku: product.sku }];
    return variants.map((variant, index) => ({ product, variant, index, key: `${product.id}-${variant.size}-${variant.color}-${index}` }));
  });
  const totalUnits = rows.reduce((sum, row) => sum + Number(row.variant.stock || 0), 0);
  const lowRows = rows.filter(({ product, variant }) => Number(variant.stock || 0) <= Number(product.lowStockThreshold || 0));
  const outRows = rows.filter(({ variant }) => Number(variant.stock || 0) === 0);
  const categoryOptions = [...new Set(rows.map(({ product }) => product.category).filter(Boolean))].sort();
  const query = search.trim().toLowerCase();
  const filteredRows = rows.filter(({ product, variant }) => {
    const stock = Number(variant.stock || 0);
    const threshold = Number(product.lowStockThreshold || 0);
    if (categoryFilter !== "All" && product.category !== categoryFilter) return false;
    if (stockFilter === "Out of stock" && stock !== 0) return false;
    if (stockFilter === "Low stock" && (stock === 0 || stock > threshold)) return false;
    if (stockFilter === "Healthy" && stock <= threshold) return false;
    if (query && ![product.name, product.brand, variant.sku, variant.color, variant.size].some((value) => String(value || "").toLowerCase().includes(query))) return false;
    return true;
  });

  const adjustStock = async (productId, variantIndex, delta) => {
    const product = products.find((item) => item.id === productId);
    const variant = product?.variants?.[variantIndex];
    if (!variant?._id) { notify("This inventory row has no saved variant ID.", "error"); return; }
    try {
      const result = await adminService.adjustInventory({ productId, variantId: variant._id, action: delta > 0 ? "increase" : "decrease", quantity: Math.abs(delta), reason: delta > 0 ? "restock" : "correction" });
      const updated = { ...variant, stock: result.data.after };
      setProducts((prev) => prev.map((item) => item.id !== productId ? item : {
        ...item, variants: item.variants.map((row, index) => index === variantIndex ? updated : row),
        stock: item.stock + result.data.delta,
      }));
      setInventoryLog((prev) => [{ id: result.data.logId, product: product.name, sku: variant.sku, change: `${result.data.delta > 0 ? "+" : ""}${result.data.delta}`, reason: delta > 0 ? "restock" : "correction", date: new Date().toISOString() }, ...prev]);
      notify(`Updated ${product.name} (${variant.color} / ${variant.size}) to ${result.data.after} units.`);
    } catch (error) { notify(error.message, "error"); }
  };

  return (
    <div className="space-y-6">
      <PageHeader breadcrumb="CATALOG / INVENTORY" title="Variant Inventory" subtitle="Track and adjust stock independently for every size and colour combination." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Variants" value={rows.length} change="SKUs tracked" positive />
        <StatCard label="Total Units" value={totalUnits} change="Across variants" positive />
        <StatCard label="Low Stock" value={lowRows.length} change="Restock soon" positive={lowRows.length === 0} />
        <StatCard label="Out of Stock" value={outRows.length} change="Variants unavailable" positive={outRows.length === 0} />
      </div>
      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="sm:col-span-2 lg:col-span-2">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#63615C] mb-1.5">Find a product or variant</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product, SKU, colour, or size" className="w-full px-3.5 py-2.5 bg-[#F7F5F0]/70 border border-[#0D0D0D]/10 rounded-lg text-sm focus:outline-none focus:border-[#0D0D0D]" />
        </label>
        <label>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#63615C] mb-1.5">Stock level</span>
          <select value={stockFilter} onChange={(event) => setStockFilter(event.target.value)} className="w-full px-3.5 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-xs font-semibold">
            <option>All</option><option>Healthy</option><option>Low stock</option><option>Out of stock</option>
          </select>
        </label>
        <label>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#63615C] mb-1.5">Category</span>
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="w-full px-3.5 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-xs font-semibold">
            <option>All</option>{categoryOptions.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <p className="sm:col-span-2 lg:col-span-4 text-[11px] text-[#63615C]">Showing {filteredRows.length} of {rows.length} size/colour variants. Low stock means at or below the product threshold.</p>
      </div>
      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#0D0D0D]/10"><h2 className="font-display font-bold text-base uppercase">Stock by variant</h2><p className="text-xs text-[#63615C] mt-1">Each size and colour combination has its own quantity.</p></div>
        <div className="overflow-x-auto"><table className="w-full text-left border-collapse min-w-[760px]">
          <thead><tr className="border-b border-[#0D0D0D]/10 text-[10px] font-bold tracking-[0.18em] uppercase text-[#63615C] bg-[#F7F5F0]/50"><th className="py-3 px-5">Product</th><th className="py-3 px-4">Colour</th><th className="py-3 px-4">Size</th><th className="py-3 px-4">Variant SKU</th><th className="py-3 px-4">Status</th><th className="py-3 px-5 text-right">Available units</th></tr></thead>
          <tbody className="divide-y divide-[#0D0D0D]/10 text-sm">{filteredRows.length === 0 ? <tr><td colSpan={6} className="py-10 text-center text-sm text-[#63615C]">No stock variants match those filters.</td></tr> : filteredRows.map(({ product, variant, index, key }) => {
            const stock = Number(variant.stock || 0);
            const threshold = Number(product.lowStockThreshold || 0);
            const status = stock === 0 ? "Out of Stock" : stock <= threshold ? "Low Stock" : "Healthy";
            return <tr key={key}><td className="py-3.5 px-5"><p className="font-semibold">{product.name}</p><p className="text-[11px] text-[#777]">{product.sku}</p></td><td className="py-3.5 px-4">{variant.color || "Default"}</td><td className="py-3.5 px-4">{variant.size || "One Size"}</td><td className="py-3.5 px-4 font-mono text-xs">{variant.sku || "—"}</td><td className="py-3.5 px-4"><StatusBadge status={status} /></td><td className="py-3.5 px-5 text-right"><div className="inline-flex items-center gap-2"><button type="button" aria-label="Decrease stock" onClick={() => adjustStock(product.id, index, -1)} className="w-8 h-8 rounded border border-[#0D0D0D]/20 font-bold hover:bg-[#0D0D0D] hover:text-white">−</button><span className="w-9 text-center font-display font-bold tabular-nums">{stock}</span><button type="button" aria-label="Increase stock by five" onClick={() => adjustStock(product.id, index, 5)} className="px-2.5 h-8 rounded bg-[#0D0D0D] text-white text-xs font-bold">+5</button></div></td></tr>;
          })}</tbody>
        </table></div>
      </div>
      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6"><h2 className="font-display font-bold text-base uppercase mb-4">Recent stock history</h2><div className="space-y-2.5 text-xs">{inventoryLog.slice(0, 8).map((log) => <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[#0D0D0D]/10"><span><strong>{log.product}</strong> ({log.sku}) — {log.reason}</span><span className="font-bold">{log.change} · {log.date}</span></div>)}</div></div>
    </div>
  );
}

// eslint-disable-next-line no-unused-vars -- Retained legacy view; the backend has no customer endpoints.
function CustomersView() {
  const { customers, navigate } = useAdmin();
  const [search, setSearch] = useState("");

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.city.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        breadcrumb="CRM / CUSTOMERS"
        title="Customers"
        subtitle="View customer spending, order history, and reach out directly on WhatsApp."
      />
      <div className="mb-5">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customers by name, email, or city..."
          className="w-full max-w-md px-4 py-2.5 bg-white border border-[#0D0D0D]/15 rounded-lg text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => navigate("/admin/customers/detail", c.id)}
            className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-5 text-left hover:border-[#0D0D0D] transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="font-display font-bold text-base">{c.name}</p>
              <StatusBadge status={c.status} />
            </div>
            <p className="text-xs text-[#63615C] mt-1">{c.email}</p>
            <p className="text-xs text-[#63615C]">{c.phone} · {c.city}</p>
            <div className="mt-4 pt-3 border-t border-[#0D0D0D]/10 flex items-center justify-between text-xs">
              <span>{c.ordersCount} orders</span>
              <span className="font-display font-bold text-sm">{formatINR(c.totalSpent)}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// eslint-disable-next-line no-unused-vars -- Retained legacy view; the backend has no customer endpoints.
function CustomerDetailView() {
  const { routeParam, customers, orders, navigate } = useAdmin();
  const customer = customers.find((c) => c.id === routeParam);
  if (!customer) return <EmptyState title="Customer not found" ctaLabel="Back" onCta={() => navigate("/admin/customers")} />;

  const custOrders = orders.filter((o) => o.customerId === customer.id);
  const aov = customer.ordersCount ? Math.round(customer.totalSpent / customer.ordersCount) : 0;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate("/admin/customers")}
        className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] uppercase text-[#63615C]"
      >
        <Icons.ArrowLeft className="w-4 h-4" />
        <span>Back to Customers</span>
      </button>

      <PageHeader
        breadcrumb={`CUSTOMERS / ${customer.name}`}
        title={customer.name}
        subtitle={`${customer.email} · ${customer.phone}`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Spent" value={formatINR(customer.totalSpent)} change="Lifetime" positive />
        <StatCard label="Total Orders" value={customer.ordersCount} change={customer.status} positive />
        <StatCard label="Average Order Value" value={formatINR(aov)} change="Per order" positive />
      </div>

      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6">
        <h2 className="font-display font-bold text-base uppercase mb-3">Saved Address</h2>
        <p className="text-sm text-[#63615C]">{customer.address}</p>
      </div>

      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6">
        <h2 className="font-display font-bold text-base uppercase mb-4">Order History</h2>
        {custOrders.length === 0 ? (
          <p className="text-sm text-[#63615C]">No recent orders logged.</p>
        ) : (
          <div className="divide-y divide-[#0D0D0D]/10">
            {custOrders.map((o) => (
              <div
                key={o.id}
                onClick={() => navigate("/admin/orders/detail", o.id)}
                className="py-3 flex items-center justify-between cursor-pointer hover:bg-[#F7F5F0]/50 px-2 rounded"
              >
                <span className="font-display font-bold text-sm">#{o.id} · {formatDate(o.createdAt)}</span>
                <div className="flex items-center gap-3">
                  <StatusBadge status={o.status} />
                  <span className="font-display font-bold text-sm">{formatINR(o.total)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// eslint-disable-next-line no-unused-vars -- Retained legacy view; the backend has no discount endpoints.
function DiscountsView() {
  const { discounts, setDiscounts, notify } = useAdmin();
  const [code, setCode] = useState("");
  const [type, setType] = useState("Percentage");
  const [value, setValue] = useState(15);
  const [minOrder, setMinOrder] = useState(1999);

  const createCoupon = (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setDiscounts((prev) => [
      {
        id: `disc-${Date.now()}`,
        code: code.trim().toUpperCase(),
        type,
        value: Number(value),
        scope: "All Products",
        minOrder: Number(minOrder),
        maxDiscount: 2000,
        startDate: new Date().toISOString().slice(0, 10),
        expiryDate: "2026-12-31",
        usageLimit: 500,
        usedCount: 0,
        active: true,
      },
      ...prev,
    ]);
    setCode("");
    notify(`Coupon ${code.toUpperCase()} created!`);
  };

  return (
    <div>
      <PageHeader
        breadcrumb="MARKETING / DISCOUNTS"
        title="Discounts & Coupons"
        subtitle="Create promo codes for seasonal drops, first-time shoppers, or VIP customers."
      />

      <form
        onSubmit={createCoupon}
        className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-[10px] font-bold uppercase mb-1">Coupon Code</label>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="WINTER25"
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm uppercase font-mono"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase mb-1">Discount Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          >
            <option value="Percentage">Percentage (%)</option>
            <option value="Fixed Amount">Fixed Amount (₹)</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase mb-1">Value</label>
          <input
            type="number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase mb-1">Min Order (₹)</label>
          <input
            type="number"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <button
          type="submit"
          className="py-2.5 bg-[#0D0D0D] text-white text-xs font-bold uppercase rounded-lg"
        >
          + Create Coupon
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {discounts.map((d) => (
          <div key={d.id} className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-lg tracking-wider">{d.code}</span>
              <StatusBadge status={d.active ? "Active" : "Inactive"} />
            </div>
            <p className="text-sm font-semibold mt-2">
              {d.type === "Percentage" ? `${d.value}% OFF` : `${formatINR(d.value)} OFF`} · {d.scope}
            </p>
            <p className="text-xs text-[#63615C] mt-1">
              Min order {formatINR(d.minOrder)} · Used {d.usedCount}/{d.usageLimit}
            </p>
            <button
              type="button"
              onClick={() =>
                setDiscounts((prev) =>
                  prev.map((x) => (x.id === d.id ? { ...x, active: !x.active } : x))
                )
              }
              className="mt-4 text-xs font-bold uppercase tracking-wider border-b border-[#0D0D0D]"
            >
              {d.active ? "Pause Coupon" : "Activate Coupon"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function HomepageCMSView() {
  const { banners, setBanners, notify } = useAdmin();
  const heroBanner = banners.find((banner) => banner.position === "hero");
  const [heroForm, setHeroForm] = useState(() => ({ title: heroBanner?.title || "", subtitle: heroBanner?.subtitle || "", image: heroBanner?.image || { url: "", publicId: "", alt: "" } }));
  const [campaignImage, setCampaignImage] = useState({ url: "", publicId: "", alt: "" });
  const [newCampTitle, setNewCampTitle] = useState("");

  const saveHero = async (e) => {
    e.preventDefault();
    if (!heroForm.image?.url) { notify("Add a hero image by uploading a file or entering an image URL.", "error"); return; }
    try {
      const payload = { title: heroForm.title, subtitle: heroForm.subtitle, image: heroForm.image, position: "hero", isActive: true };
      const result = heroBanner ? await adminService.updateBanner(heroBanner._id, payload) : await adminService.createBanner(payload);
      setBanners((prev) => heroBanner ? prev.map((item) => item._id === heroBanner._id ? result.data : item) : [...prev, result.data]);
      notify("Homepage hero banner saved.");
    } catch (error) { notify(error.message, "error"); }
  };

  const addCampaign = async (e) => {
    e.preventDefault();
    if (!newCampTitle.trim() || !campaignImage.url) { notify("Enter a campaign title and choose an image.", "error"); return; }
    try {
      const result = await adminService.createBanner({ title: newCampTitle.trim(), image: campaignImage, ctaLink: "/products", position: "promotional", isActive: true });
      setBanners((prev) => [...prev, result.data]); setNewCampTitle(""); setCampaignImage({ url: "", publicId: "", alt: "" }); notify("Homepage campaign saved.");
    } catch (error) { notify(error.message, "error"); }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        breadcrumb="STOREFRONT / HOMEPAGE CMS"
        title="Homepage Content"
        subtitle="Edit your hero banner and promotional campaign spotlight without touching any code."
      />

      {/* Hero CMS */}
      <form onSubmit={saveHero} className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 space-y-4">
        <h2 className="font-display font-bold text-lg uppercase">Hero Banner</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase mb-1">Hero Headline</label>
            <input
              type="text"
              value={heroForm.title}
              onChange={(e) => setHeroForm({ ...heroForm, title: e.target.value })}
              className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
            />
          </div>
          <p className="self-end pb-2 text-xs text-[#63615C]">The hero call-to-action is part of the storefront design, so no button label is needed here.</p>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase mb-1">Subtitle</label>
          <textarea
            rows={2}
            value={heroForm.subtitle}
            onChange={(e) => setHeroForm({ ...heroForm, subtitle: e.target.value })}
            className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
          />
        </div>
        <div>
          <ImageUploadField key={heroForm.image.url} label="Hero image" value={heroForm.image} onChange={(image) => setHeroForm((current) => ({ ...current, image }))} />
        </div>
        <button
          type="submit"
          className="px-6 py-2.5 bg-[#0D0D0D] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
        >
          Save Hero Changes
        </button>
      </form>

      {/* Campaign Spotlight Ads */}
      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 space-y-5">
        <h2 className="font-display font-bold text-lg uppercase">Promotional Campaign Spotlight</h2>
        <form onSubmit={addCampaign} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <label className="lg:col-span-4">
            <span className="block text-[10px] font-bold uppercase tracking-wider mb-1">Campaign heading</span>
            <input type="text" required value={newCampTitle} onChange={(e) => setNewCampTitle(e.target.value)} placeholder="e.g., WINTER ARCHIVE DROP" className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm" />
          </label>
          <div className="lg:col-span-6">
            <ImageUploadField key={campaignImage.url} label="Campaign image" value={campaignImage} onChange={setCampaignImage} compact />
          </div>
          <button type="submit" className="lg:col-span-2 px-5 py-3 bg-[#0D0D0D] text-white text-xs font-bold uppercase rounded-lg hover:bg-[#292929] transition-colors">
            + Add Campaign
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {banners.filter((banner) => banner.position !== "hero").map((c) => (
            <div key={c._id} className="border border-[#0D0D0D]/10 rounded-xl overflow-hidden">
              <img src={c.image?.url} alt={c.title} className="w-full h-36 object-cover" />
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <p className="font-display font-bold text-sm">{c.title}</p>
                  <StatusBadge status={c.isActive ? "Active" : "Inactive"} />
                </div>
                <p className="text-xs text-[#63615C] mt-1 line-clamp-2">{c.subtitle}</p>
                <div className="mt-4">
                  <ImageUploadField
                    key={c.image?.url || ""}
                    label="Campaign image"
                    compact
                    value={c.image}
                    onChange={async (image) => {
                      try {
                        const result = await adminService.updateBanner(c._id, { image });
                        setBanners((prev) => prev.map((item) => item._id === c._id ? result.data : item));
                        notify(`Image updated for ${c.title}.`);
                      } catch (error) { notify(error.message, "error"); }
                    }}
                  />
                </div>
                <div className="flex gap-4 mt-3"><button type="button" onClick={async () => { try { const result = await adminService.toggleBanner(c._id); setBanners((prev) => prev.map((item) => item._id === c._id ? result.data : item)); } catch (error) { notify(error.message, "error"); } }} className="text-xs font-bold uppercase">Toggle</button><button type="button" onClick={async () => { try { await adminService.deleteBanner(c._id); setBanners((prev) => prev.filter((item) => item._id !== c._id)); } catch (error) { notify(error.message, "error"); } }} className="text-xs font-bold uppercase text-[#D9381E]">Delete</button></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AnalyticsView() {
  const { products, dashboard } = useAdmin();
  const [tab, setTab] = useState("topSelling");

  const sortedProducts = useMemo(() => {
    const copy = [...products];
    if (tab === "topSelling") return copy.sort((a, b) => b.stock - a.stock);
    if (tab === "highestRev") return copy.sort((a, b) => a.stock - b.stock);
    return copy.sort((a, b) => (a.stock > 0 ? 1 : 0) - (b.stock > 0 ? 1 : 0));
  }, [products, tab]);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="INSIGHTS / ANALYTICS"
        title="Store Analytics"
        subtitle="Review catalog status and variant inventory from the connected database."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Products" value={dashboard?.catalog?.activeProducts ?? 0} change="MongoDB catalog" positive />
        <StatCard label="Categories" value={dashboard?.catalog?.totalCategories ?? 0} change="Catalog records" positive />
        <StatCard label="Brands" value={dashboard?.catalog?.totalBrands ?? 0} change="Catalog records" positive />
        <StatCard label="Low Stock Variants" value={dashboard?.inventory?.lowStockVariants ?? 0} change="Inventory records" positive={(dashboard?.inventory?.lowStockVariants ?? 0) === 0} />
      </div>

      {/* Top Products Leaderboard */}
      <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="font-display font-bold text-lg uppercase">Product Performance</h2>
          <div className="flex gap-2">
            {[
              { id: "topSelling", label: "Highest Stock" },
              { id: "highestRev", label: "Lowest Stock" },
              { id: "lowPerf", label: "Out of Stock" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                  tab === t.id ? "bg-[#0D0D0D] text-white" : "bg-[#F7F5F0] text-[#63615C]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#0D0D0D]/10">
          {sortedProducts.slice(0, 5).map((p, idx) => (
            <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="font-display font-extrabold text-sm text-[#63615C] w-6">
                  #{idx + 1}
                </span>
                <img src={p.images[0]} alt={p.name} className="w-10 h-12 object-cover rounded" />
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm truncate">{p.name}</p>
                  <p className="text-xs text-[#63615C]">{p.brand} · {p.stock} in stock</p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-display font-bold text-sm">{p.stock} units</p>
                <p className="text-[11px] text-[#63615C]">Across variants</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   15. STORE SETTINGS (Centralized WhatsApp, Shipping, Tax & RBAC Protected)
   ============================================================================ */

function SettingsView() {
  const { settings, setSettings, can, user, notify } = useAdmin();
  const [form, setForm] = useState({ ...INITIAL_SETTINGS, ...settings, contactEmail: settings.supportEmail, phone: settings.supportPhone });
  const canManage = can("settings:manage");

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canManage) {
      notify("Only Super Admins can update store settings.", "error");
      return;
    }
    try {
      const result = await adminService.updateSettings({
        storeName: form.storeName, supportEmail: form.contactEmail, supportPhone: form.phone,
        address: form.address, logoText: form.logoText, whatsappNumber: form.whatsappNumber,
        whatsappAutoConfirm: form.whatsappAutoConfirm, whatsappGreeting: form.whatsappGreeting,
        currency: form.currency, currencySymbol: form.currencySymbol, taxRate: Number(form.taxRate),
        taxInclusive: form.taxInclusive, freeShippingThreshold: Number(form.freeShippingThreshold),
        flatShippingRate: Number(form.flatShippingRate), codEnabled: form.codEnabled,
        allowCancellationWindowHours: Number(form.allowCancellationWindowHours),
        lowStockDefaultThreshold: Number(form.lowStockDefaultThreshold), maintenanceMode: form.maintenanceMode,
      });
      setSettings({ ...result.data, contactEmail: result.data.supportEmail, phone: result.data.supportPhone });
      notify("Store settings saved successfully.");
    } catch (error) { notify(error.message, "error"); }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        breadcrumb="CONFIGURATION / SETTINGS"
        title="Store Settings"
        subtitle="Configure your brand details, centralized WhatsApp ordering number, tax, and shipping rules."
      />

      {!canManage && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          You are signed in as <strong>{user?.role}</strong>. Store settings are read-only for
          your role; contact a Super Admin to make changes.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* General Store Details */}
        <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 space-y-4">
          <h2 className="font-display font-bold text-base uppercase">General Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Store Name
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Support Email
              </label>
              <input
                type="email"
                disabled={!canManage}
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Store Phone
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Store Address
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
          </div>
        </div>

        {/* Centralized WhatsApp Ordering Configuration */}
        <div className="bg-white border border-[#128C7E]/30 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#128C7E]">
            <Icons.WhatsApp className="w-5 h-5" />
            <h2 className="font-display font-bold text-base uppercase text-[#0D0D0D]">
              WhatsApp Ordering (Centralized)
            </h2>
          </div>
          <p className="text-xs text-[#63615C]">
            This single number powers every “Buy on WhatsApp” button and Cart checkout across the
            Trendy Hubs storefront.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Merchant WhatsApp Number (with country code)
                <HelpTooltip text="Enter digits only with country code, e.g. 919912050594 for India." />
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm font-mono disabled:bg-neutral-50"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Default Greeting Message
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={form.whatsappGreeting}
                onChange={(e) => setForm({ ...form, whatsappGreeting: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={form.whatsappAutoConfirm}
              onChange={(e) => setForm({ ...form, whatsappAutoConfirm: e.target.checked })}
            />
            Send automatic order confirmation template when an order is marked Confirmed
          </label>
        </div>

        {/* Currency, Tax & Shipping */}
        <div className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 space-y-4">
          <h2 className="font-display font-bold text-base uppercase">
            Currency, Tax & Shipping
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Currency
              </label>
              <input
                type="text"
                disabled
                value={`${form.currencySymbol} ${form.currency}`}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/15 bg-neutral-50 rounded-lg text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                GST / Tax Rate (%)
              </label>
              <input
                type="number"
                disabled={!canManage}
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Cancellation Window (Hours)
              </label>
              <input
                type="number"
                disabled={!canManage}
                value={form.allowCancellationWindowHours}
                onChange={(e) =>
                  setForm({ ...form, allowCancellationWindowHours: e.target.value })
                }
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Free Shipping Above (₹)
              </label>
              <input
                type="number"
                disabled={!canManage}
                value={form.freeShippingThreshold}
                onChange={(e) => setForm({ ...form, freeShippingThreshold: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
                Standard Shipping Fee (₹)
              </label>
              <input
                type="number"
                disabled={!canManage}
                value={form.flatShippingRate}
                onChange={(e) => setForm({ ...form, flatShippingRate: e.target.value })}
                className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm disabled:bg-neutral-50"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={form.codEnabled}
                  onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })}
                />
                Enable Cash on Delivery (COD)
              </label>
            </div>
          </div>
        </div>

        {canManage && (
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-7 py-3 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.18em] uppercase rounded-lg hover:bg-[#222]"
            >
              Save All Settings
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

/* ============================================================================
   16. ADMIN PROFILE & ROLE PREFERENCES
   ============================================================================ */

function ProfileView() {
  const { user, setUser, notify, logout } = useAdmin();
  const [name, setName] = useState(user?.name || "");
  const [profileImage, setProfileImage] = useState(user?.profileImage || { url: "", publicId: "", alt: "" });
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const nextUsername = name.trim();
      if (nextUsername.length < 3 || nextUsername.length > 40) {
        throw new Error("Username must be between 3 and 40 characters.");
      }
      const result = await adminService.updateProfile({ username: nextUsername, profileImage });
      const admin = result.data;
      setUser({ ...user, ...admin, name: admin.username, email: admin.username, avatar: admin.username.slice(0, 2).toUpperCase() });
      notify("Admin username updated.");
    } catch (error) { notify(error.message, "error"); }
    finally { setProfileSaving(false); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify("New password and confirmation do not match.", "error");
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      notify("New password must be between 8 and 72 characters.", "error");
      return;
    }
    setPasswordSaving(true);
    try {
      await adminService.changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify("Password changed. Please sign in with your new password.");
      await logout();
    } catch (error) { notify(error.message, "error"); }
    finally { setPasswordSaving(false); }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        breadcrumb="ACCOUNT / PROFILE"
        title="Admin Profile"
        subtitle="Manage your personal account details, security, and notification preferences."
      />

      <form onSubmit={handleSaveProfile} className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4 pb-5 border-b border-[#0D0D0D]/10">
          <AdminAvatar user={{ ...user, profileImage }} className="w-16 h-16 text-xl font-extrabold" />
          <div>
            <p className="font-display font-bold text-lg">{user?.name}</p>
            <p className="text-xs text-[#63615C]">{user?.role} · Trendy Hubs HQ</p>
          </div>
        </div>

        <div className="max-w-xl">
          <ImageUploadField label="Profile photo" value={profileImage} onChange={setProfileImage} />
          <p className="mt-1 text-[10px] text-[#63615C]">Upload a JPG, PNG, WEBP, or AVIF image up to 5 MB, or paste an image URL.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1">
              Admin Username
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={profileSaving} className="px-7 py-3 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.18em] uppercase rounded-lg disabled:opacity-50">
            {profileSaving ? "Saving…" : "Save Profile"}
          </button>
        </div>
      </form>

      <form onSubmit={handleChangePassword} className="bg-white border border-[#0D0D0D]/10 rounded-2xl p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="text-base font-bold">Change password</h2>
          <p className="mt-1 text-xs text-[#63615C]">You will be signed out after the password changes.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider">
            Current password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="mt-1 block w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm normal-case font-normal tracking-normal"
          />
          </label>
          <label className="block text-[10px] font-bold uppercase tracking-wider">
            New password
          <input
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password..."
            className="mt-1 block w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm normal-case font-normal tracking-normal"
          />
          </label>
        </div>
        <label className="block max-w-md text-[10px] font-bold uppercase tracking-wider">
          Confirm new password
          <input
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            className="mt-1 block w-full px-4 py-2.5 border border-[#0D0D0D]/20 rounded-lg text-sm normal-case font-normal tracking-normal"
          />
        </label>
        <div className="flex justify-end">
          <button type="submit" disabled={passwordSaving} className="px-7 py-3 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.18em] uppercase rounded-lg disabled:opacity-50">
            {passwordSaving ? "Changing…" : "Change Password"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
   17. MAIN ADMIN ROUTER SHELL & DEFAULT EXPORT
   ============================================================================ */

function AdminShell() {
  const { user, route, authReady } = useAdmin();

  const renderView = () => {
    switch (route) {
      case "/admin":
        return <DashboardView />;
      case "/admin/products":
        return <ProductsView />;
      case "/admin/products/new":
        return <ProductFormView isEdit={false} />;
      case "/admin/products/edit":
        return <ProductFormView isEdit={true} />;
      case "/admin/products/import":
        return <BulkImportView />;
      case "/admin/categories":
        return <CategoriesView />;
      case "/admin/brands":
        return <BrandsView />;
      case "/admin/inventory":
        return <InventoryView />;
      case "/admin/homepage":
        return <HomepageCMSView />;
      case "/admin/analytics":
        return <AnalyticsView />;
      case "/admin/settings":
        return <SettingsView />;
      case "/admin/profile":
        return <ProfileView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="font-sans antialiased selection:bg-[#0D0D0D] selection:text-white">
      <style>{`
        .font-display { font-family: 'Syne', sans-serif; }
        .font-serif { font-family: 'Cormorant Garamond', Georgia, serif; }
        .font-sans { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
        @keyframes modalIn {
          from { opacity: 0; transform: scale(0.96) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideRight {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }
        @keyframes adminFadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-modalIn { animation: modalIn 0.24s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-slideUp { animation: slideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-slideRight { animation: slideRight 0.28s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-fadeIn { animation: adminFadeIn 0.18s ease-out both; }
      `}</style>

      {!authReady ? (
        <div className="min-h-screen flex items-center justify-center text-xs font-bold tracking-[0.2em] uppercase text-[#63615C]">Restoring secure session…</div>
      ) : !user ? (
        <LoginScreen />
      ) : (
        <AdminLayout>{renderView()}</AdminLayout>
      )}

      <ConfirmDialog />
      <ToastContainer />
      <CommandPalette />

    </div>
  );
}

export default function App() {
  return (
    <AdminProvider>
      <AdminShell />
    </AdminProvider>
  );
}

