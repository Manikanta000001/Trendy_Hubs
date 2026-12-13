import React, {
  useState,
  useEffect,
  useRef,
  useContext,
  createContext,
  useMemo,
  useCallback,
} from "react";

/* ============================================================================
   1. CENTRAL CONFIGURATION & UTILITIES
   ============================================================================ */

const SITE_CONFIG = {
  brandName: "TRENDY HUBS",
  whatsappNumber: "919912050594",
  supportEmail: "concierge@trendyhubs.in",
  freeShippingThreshold: 2499,
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=80";

const formatINR = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const openWhatsAppWithMessage = (message) => {
  const url = `https://wa.me/${SITE_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
};

const buildSingleProductWhatsAppMessage = (product, variant, customer) => {
  return [
    "Hello Trendy Hubs,",
    "",
    "I would like to order:",
    "",
    `Product: ${product.name}`,
    `Brand: ${product.brand}`,
    `Size: ${variant.size}`,
    `Color: ${variant.color}`,
    `Quantity: ${variant.quantity}`,
    `Price: ${formatINR(product.salePrice * variant.quantity)}`,
    "",
    `Customer Name: ${customer.name || "Not provided"}`,
    `Phone: ${customer.phone || "Not provided"}`,
    `Address: ${customer.address || "Not provided"}`,
    `City: ${customer.city || "Not provided"}`,
    `State: ${customer.state || "Not provided"}`,
    `Pincode: ${customer.pincode || "Not provided"}`,
    "",
    "Please confirm my order.",
  ].join("\n");
};

const buildCartWhatsAppMessage = (cart, total, customer) => {
  const itemsBlock = cart
    .map(
      (item) =>
        `${item.brand} ${item.name}\nSize: ${item.selectedSize}\nColor: ${item.selectedColor}\nQty: ${item.quantity}\nPrice: ${formatINR(
          item.salePrice * item.quantity
        )}`
    )
    .join("\n\n");

  return [
    "TRENDY HUBS ORDER",
    "",
    itemsBlock,
    "",
    `TOTAL: ${formatINR(total)}`,
    "",
    "CUSTOMER:",
    "",
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}`,
    customer.email ? `Email: ${customer.email}` : null,
    `Address: ${customer.address}`,
    `City: ${customer.city}`,
    `State: ${customer.state}`,
    `Pincode: ${customer.pincode}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
};

/* ============================================================================
   2. EDITORIAL DATA CATALOG (Backend-Ready Structure)
   ============================================================================ */

const PRODUCTS = [
  {
    id: 1,
    brand: "Nike",
    name: "Oversized Heavyweight Essential Tee",
    description: "Drop-shoulder 260 GSM combed cotton silhouette with architectural drape.",
    price: 1499,
    salePrice: 1099,
    discount: 27,
    category: "Streetwear",
    gender: "Men",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [
      { name: "Obsidian Black", hex: "#141414" },
      { name: "Chalk White", hex: "#F5F5F2" },
      { name: "Washed Olive", hex: "#555B4B" },
    ],
    images: [
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "Trending",
    featured: true,
    horizontal: true,
    trending: true,
    isNew: true,
    rating: 4.9,
    reviews: 142,
    inStock: true,
  },
  {
    id: 2,
    brand: "Adidas",
    name: "Campus 00s Suede Low",
    description: "Chunky archival skate-inspired proportions crafted in brushed suede.",
    price: 9999,
    salePrice: 7499,
    discount: 25,
    category: "Sneakers",
    gender: "Unisex",
    sizes: ["7", "8", "9", "10"],
    colors: [
      { name: "Core Black", hex: "#181818" },
      { name: "Chalk Sand", hex: "#D6CFC2" },
    ],
    images: [
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "Limited Drop",
    featured: true,
    horizontal: true,
    trending: true,
    isNew: true,
    rating: 4.8,
    reviews: 98,
    inStock: true,
  },
  {
    id: 3,
    brand: "Zara",
    name: "Tailored Wool-Blend Trench Coat",
    description: "Fluid double-breasted editorial cut designed for layered city movement.",
    price: 8999,
    salePrice: 6499,
    discount: 28,
    category: "Essentials",
    gender: "Women",
    sizes: ["XS", "S", "M", "L"],
    colors: [
      { name: "Warm Camel", hex: "#B99771" },
      { name: "Espresso", hex: "#382B24" },
    ],
    images: [
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "Editor's Pick",
    featured: true,
    horizontal: true,
    trending: true,
    isNew: true,
    rating: 4.9,
    reviews: 76,
    inStock: true,
  },
  {
    id: 4,
    brand: "Levi's",
    name: "568 Loose Straight Selvedge Denim",
    description: "Relaxed vintage-wash heavyweight denim with authentic fade character.",
    price: 4599,
    salePrice: 3199,
    discount: 30,
    category: "Denim",
    gender: "Men",
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Vintage Indigo", hex: "#394D6B" },
      { name: "Charcoal Wash", hex: "#2E2F33" },
    ],
    images: [
      "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "Bestseller",
    featured: true,
    horizontal: true,
    trending: false,
    isNew: false,
    rating: 4.7,
    reviews: 115,
    inStock: true,
  },
  {
    id: 5,
    brand: "Puma",
    name: "RS-X Reinvented Runner",
    description: "Bold sculptural midsole with breathable mesh and tonal suede overlays.",
    price: 8999,
    salePrice: 5999,
    discount: 33,
    category: "Sneakers",
    gender: "Unisex",
    sizes: ["7", "8", "9", "10"],
    colors: [
      { name: "Cloud Grey", hex: "#D9D9D7" },
      { name: "Crimson Accent", hex: "#B93829" },
    ],
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "33% OFF",
    featured: false,
    horizontal: true,
    trending: true,
    isNew: false,
    rating: 4.8,
    reviews: 64,
    inStock: true,
  },
  {
    id: 6,
    brand: "H&M",
    name: "Boxy Bouclé Zip Overshirt",
    description: "Textured mid-weight layering piece with concealed matte-metal zip.",
    price: 3999,
    salePrice: 2799,
    discount: 30,
    category: "Essentials",
    gender: "Men",
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Oatmeal", hex: "#DFD7C8" },
      { name: "Slate", hex: "#4D535B" },
    ],
    images: [
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "New Season",
    featured: false,
    horizontal: true,
    trending: true,
    isNew: true,
    rating: 4.6,
    reviews: 53,
    inStock: true,
  },
  {
    id: 7,
    brand: "Jack & Jones",
    name: "Utility Parachute Cargo Pant",
    description: "Articulated knees, cinch cuffs, and crisp water-repellent twill.",
    price: 3499,
    salePrice: 2399,
    discount: 31,
    category: "Streetwear",
    gender: "Men",
    sizes: ["S", "M", "L", "XL"],
    colors: [
      { name: "Stone Khaki", hex: "#B5AA96" },
      { name: "Pitch Black", hex: "#171717" },
    ],
    images: [
      "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "Street Edit",
    featured: false,
    horizontal: false,
    trending: false,
    isNew: true,
    rating: 4.7,
    reviews: 81,
    inStock: true,
  },
  {
    id: 8,
    brand: "Zara",
    name: "Structured Cropped Moto Jacket",
    description: "Supple vegan leather tailored with sharp lapels and silver hardware.",
    price: 6999,
    salePrice: 4899,
    discount: 30,
    category: "Streetwear",
    gender: "Women",
    sizes: ["XS", "S", "M", "L"],
    colors: [
      { name: "Jet Black", hex: "#111111" },
      { name: "Oxblood", hex: "#592226" },
    ],
    images: [
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "Trending",
    featured: false,
    horizontal: true,
    trending: true,
    isNew: true,
    rating: 4.9,
    reviews: 109,
    inStock: true,
  },
  {
    id: 9,
    brand: "Nike",
    name: "Air Max Pulse Street Edition",
    description: "Point-loaded air cushioning engineered for effortless all-day cadence.",
    price: 13995,
    salePrice: 10495,
    discount: 25,
    category: "Sneakers",
    gender: "Unisex",
    sizes: ["7", "8", "9", "10"],
    colors: [
      { name: "Photon Dust", hex: "#E5E5E3" },
      { name: "Anthracite", hex: "#2A2B2E" },
    ],
    images: [
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=900&q=85",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=85",
    ],
    badge: "Icon",
    featured: false,
    horizontal: false,
    trending: false,
    isNew: true,
    rating: 4.9,
    reviews: 134,
    inStock: true,
  },
];

const BRANDS_LIST = [
  {
    name: "Nike",
    origin: "BEAVERTON, USA",
    tagline: "Kinetic sportswear & iconic air-cushioned silhouettes.",
    image:
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Adidas",
    origin: "HERZOGENAURACH, DE",
    tagline: "Three-stripe archival heritage rebuilt for modern streets.",
    image:
      "https://images.unsplash.com/photo-1518002171953-a080ee817e1f?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Puma",
    origin: "GERMANY",
    tagline: "Futuristic runners & motorsport-inspired street layers.",
    image:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Levi's",
    origin: "SAN FRANCISCO, USA",
    tagline: "Authentic selvedge denim crafted to age with your story.",
    image:
      "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Zara",
    origin: "GALICIA, SPAIN",
    tagline: "Runway-speed tailoring & architectural minimalism.",
    image:
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "H&M",
    origin: "STOCKHOLM, SE",
    tagline: "Scandinavian everyday essentials with elevated textures.",
    image:
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Jack & Jones",
    origin: "DENMARK",
    tagline: "Sharp Nordic denim, cargos, and effortless menswear.",
    image:
      "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=900&q=80",
  },
];

const AD_CAMPAIGNS = [
  {
    id: "01",
    eyebrow: "NEW SEASON — SPRING / SUMMER 2026",
    title: "THE EVERYDAY EDIT",
    subtitle:
      "Minimalist silhouettes, heavyweight jerseys, and clean tailoring built for fluid city movement.",
    cta: "EXPLORE EDIT",
    route: "/new",
    image:
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1800&q=85",
  },
  {
    id: "02",
    eyebrow: "WEEKEND DROP — LIMITED ARCHIVE",
    title: "UP TO 40% OFF",
    subtitle:
      "Curated reductions across Nike, Zara, Levi's, and Adidas—available only while sizes last.",
    cta: "SHOP SALE",
    route: "/sale",
    image:
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1800&q=85",
  },
  {
    id: "03",
    eyebrow: "SNEAKER CULTURE — VERIFIED PAIRS",
    title: "STEP INTO SOMETHING NEW",
    subtitle:
      "Sculptural runners, suede terrace classics, and limited-edition drops authenticated pair by pair.",
    cta: "SHOP SNEAKERS",
    route: "/sneakers",
    image:
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=1800&q=85",
  },
];

const EDITORIAL_CATEGORIES = [
  {
    name: "MEN",
    subtitle: "Architectural Streetwear",
    count: "48 PIECES",
    route: "/men",
    image:
      "https://images.unsplash.com/photo-1516826957135-700dedea698c?auto=format&fit=crop&w=1000&q=80",
    span: "md:col-span-7",
    height: "h-[420px] md:h-[520px]",
  },
  {
    name: "WOMEN",
    subtitle: "Fluid Tailoring",
    count: "54 PIECES",
    route: "/women",
    image:
      "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1000&q=80",
    span: "md:col-span-5",
    height: "h-[420px] md:h-[520px]",
  },
  {
    name: "SNEAKERS",
    subtitle: "Verified Grails",
    count: "32 PAIRS",
    route: "/sneakers",
    image:
      "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=1000&q=80",
    span: "md:col-span-4",
    height: "h-[360px] md:h-[420px]",
  },
  {
    name: "DENIM",
    subtitle: "Selvedge & Loose Cuts",
    count: "24 PIECES",
    route: "/products",
    filterCategory: "Denim",
    image:
      "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=1000&q=80",
    span: "md:col-span-4",
    height: "h-[360px] md:h-[420px]",
  },
  {
    name: "STREETWEAR",
    subtitle: "Heavyweight Drops",
    count: "40 PIECES",
    route: "/products",
    filterCategory: "Streetwear",
    image:
      "https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=1000&q=80",
    span: "md:col-span-4",
    height: "h-[360px] md:h-[420px]",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "Trendy Hubs feels like browsing a Parisian lookbook, yet ordering took twenty seconds on WhatsApp. My Campus 00s arrived double-boxed in 48 hours.",
    name: "Rohan Kapoor",
    location: "Mumbai",
    item: "Adidas Campus 00s Suede Low",
    rating: 5,
  },
  {
    quote:
      "The curation is unmatched—zero filler, every silhouette sits right. Their stylist even helped me pick between S and M before dispatch.",
    name: "Ananya Nair",
    location: "Bengaluru",
    item: "Zara Tailored Wool-Blend Trench",
    rating: 5,
  },
  {
    quote:
      "Finally a fashion store where the heavyweight tees actually feel 260 GSM. Effortless multi-item WhatsApp checkout and crisp packaging.",
    name: "Kabir Malhotra",
    location: "New Delhi",
    item: "Nike Oversized Essential Tee",
    rating: 5,
  },
];

const FAQ_ITEMS = [
  {
    q: "How do I order on Trendy Hubs?",
    a: "Simply add your favorite pieces to your bag or tap 'Buy on WhatsApp' on any product. Enter your delivery details and send the pre-filled message to our concierge to confirm instantly.",
  },
  {
    q: "How does WhatsApp ordering work?",
    a: "When you confirm your order, a structured summary of your items, sizes, colors, and shipping address opens in WhatsApp. Our live team verifies stock in real time and shares payment or COD confirmation.",
  },
  {
    q: "Do you offer Cash on Delivery (COD)?",
    a: "Yes, COD is available across 18,000+ pin codes in India, alongside UPI, Credit/Debit Cards, and Net Banking links shared securely via our official concierge.",
  },
  {
    q: "How long does delivery take?",
    a: "Metro cities receive express delivery within 2–3 business days. Pan-India orders typically arrive within 4–6 business days with live tracking links.",
  },
  {
    q: "What is the return & exchange policy?",
    a: "We offer a hassle-free 7-day size exchange or store credit window on unworn items with original tags and packaging intact.",
  },
  {
    q: "Are all products 100% authentic?",
    a: "Every single garment and sneaker is sourced exclusively through authorized brand partners and undergoes a multi-point quality check prior to dispatch.",
  },
];

/* ============================================================================
   3. CUSTOM MINIMAL SVG ICONS (Zero Lucide React)
   ============================================================================ */

const Icons = {
  Search: ({ className = "w-5 h-5" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="11" cy="11" r="7.2" />
      <path d="M20 20L16.2 16.2" strokeLinecap="round" />
    </svg>
  ),
  Heart: ({ className = "w-5 h-5", filled = false }) => (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path
        d="M12 20.5S4 15.2 4 9.3C4 6.5 6.2 4.5 8.8 4.5C10.4 4.5 11.4 5.3 12 6.4C12.6 5.3 13.6 4.5 15.2 4.5C17.8 4.5 20 6.5 20 9.3C20 15.2 12 20.5 12 20.5Z"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Bag: ({ className = "w-5 h-5" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 8H18L19.2 20H4.8L6 8Z" strokeLinejoin="round" />
      <path d="M9 8V6.5C9 4.8 10.3 3.5 12 3.5C13.7 3.5 15 4.8 15 6.5V8" strokeLinecap="round" />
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
  ArrowUpRight: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M7 17L17 7M9 7H17V15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Close: ({ className = "w-5 h-5" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M6 6L18 18M18 6L6 18" strokeLinecap="round" />
    </svg>
  ),
  Menu: ({ className = "w-5 h-5" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 8H20M4 16H16" strokeLinecap="round" />
    </svg>
  ),
  Plus: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 5V19M5 12H19" strokeLinecap="round" />
    </svg>
  ),
  Minus: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M5 12H19" strokeLinecap="round" />
    </svg>
  ),
  Trash: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 7H20M9 7V5H15V7M7 7L8 19H16L17 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Filter: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 7H20M7 12H17M10 17H14" strokeLinecap="round" />
    </svg>
  ),
  Star: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.5L14.9 8.4L21.4 9.3L16.7 13.9L17.8 20.4L12 17.3L6.2 20.4L7.3 13.9L2.6 9.3L9.1 8.4L12 2.5Z" />
    </svg>
  ),
  Check: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 12.5L9.5 17L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  WhatsApp: ({ className = "w-4 h-4" }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path
        d="M20 11.5C20 16.2 16.2 20 11.5 20C10 20 8.6 19.6 7.4 18.9L4 20L5.1 16.7C4.4 15.4 4 14 4 12.5C4 7.8 7.8 4 12.5 4C16.8 4 20 7.4 20 11.5Z"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 9.2C9.8 11.4 12.1 13.7 14.3 14C14.7 14 15.3 13.5 15.5 13.1"
        strokeLinecap="round"
      />
    </svg>
  ),
};

/* ============================================================================
   4. GLOBAL STORE PROVIDER (Cart, Wishlist, Router, GSAP Loader, Toast)
   ============================================================================ */

const StoreContext = createContext(null);

function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

function StoreProvider({ children }) {
  const [route, setRoute] = useState("/");
  const [routeParams, setRouteParams] = useState({});
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [whatsappModalProduct, setWhatsappModalProduct] = useState(null);
  const [toast, setToast] = useState(null);
  const [gsapEngine, setGsapEngine] = useState({ ready: false, gsap: null, ScrollTrigger: null });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [transitionPhase, setTransitionPhase] = useState("initial");
  const cartIconRef = useRef(null);
  const toastTimerRef = useRef(null);
  const transitionTimersRef = useRef([]);

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem("trendy_hubs_cart_v1");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem("trendy_hubs_wishlist_v1");
      return saved ? JSON.parse(saved) : [1, 3];
    } catch {
      return [1, 3];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("trendy_hubs_cart_v1", JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem("trendy_hubs_wishlist_v1", JSON.stringify(wishlist));
    } catch {
      // ignore storage quota errors
    }
  }, [wishlist]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  // Dynamically load Editorial Google Fonts + GSAP & ScrollTrigger
  useEffect(() => {
    if (!document.getElementById("trendy-hubs-fonts")) {
      const link = document.createElement("link");
      link.id = "trendy-hubs-fonts";
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,500;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap";
      document.head.appendChild(link);
    }

    const loadScript = (src, id) =>
      new Promise((resolve) => {
        if (document.getElementById(id)) {
          resolve();
          return;
        }
        const s = document.createElement("script");
        s.id = id;
        s.src = src;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.body.appendChild(s);
      });

    let active = true;
    (async () => {
      await loadScript(
        "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js",
        "gsap-core-cdn"
      );
      await loadScript(
        "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js",
        "gsap-st-cdn"
      );
      if (active && window.gsap) {
        if (window.ScrollTrigger) {
          window.gsap.registerPlugin(window.ScrollTrigger);
        }
        setGsapEngine({
          ready: true,
          gsap: window.gsap,
          ScrollTrigger: window.ScrollTrigger || null,
        });
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Initial black TRENDY HUBS curtain reveal on first load
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setTransitionPhase("idle");
      return;
    }
    const t1 = setTimeout(() => setTransitionPhase("leaving"), 520);
    const t2 = setTimeout(() => setTransitionPhase("idle"), 960);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const showToast = useCallback((message) => {
    setToast({ message, id: Date.now() });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const navigate = useCallback(
    (path, params = {}) => {
      // Clear any pending transition timers if user clicks rapidly
      transitionTimersRef.current.forEach((id) => clearTimeout(id));
      transitionTimersRef.current = [];

      if (reducedMotion) {
        setRoute(path);
        setRouteParams(params);
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }

      setTransitionPhase("entering");

      const tSwap = setTimeout(() => {
        setRoute(path);
        setRouteParams(params);
        window.scrollTo({ top: 0, behavior: "auto" });
      }, 340);

      const tLeave = setTimeout(() => {
        setTransitionPhase("leaving");
      }, 480);

      const tIdle = setTimeout(() => {
        setTransitionPhase("idle");
      }, 920);

      transitionTimersRef.current = [tSwap, tLeave, tIdle];
    },
    [reducedMotion]
  );

  const addToCart = useCallback(
    (product, options = {}, clickEvent = null) => {
      const selectedSize = options.size || product.sizes[0];
      const selectedColor = options.color || product.colors[0]?.name || "Standard";
      const quantity = options.quantity || 1;
      const cartKey = `${product.id}-${selectedSize}-${selectedColor}`;

      setCart((prev) => {
        const existingIndex = prev.findIndex((item) => item.cartKey === cartKey);
        if (existingIndex > -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + quantity,
          };
          return updated;
        }
        return [
          ...prev,
          {
            ...product,
            cartKey,
            selectedSize,
            selectedColor,
            quantity,
          },
        ];
      });

      if (gsapEngine.ready && gsapEngine.gsap && !reducedMotion && cartIconRef.current) {
        const gsap = gsapEngine.gsap;
        const targetRect = cartIconRef.current.getBoundingClientRect();
        if (clickEvent?.clientX && clickEvent?.clientY) {
          const dot = document.createElement("div");
          dot.style.cssText = `position:fixed;left:${clickEvent.clientX}px;top:${clickEvent.clientY}px;width:14px;height:14px;border-radius:9999px;background:#0D0D0D;z-index:9999;pointer-events:none;transform:translate(-50%,-50%);`;
          document.body.appendChild(dot);
          gsap.to(dot, {
            left: targetRect.left + targetRect.width / 2,
            top: targetRect.top + targetRect.height / 2,
            scale: 0.3,
            opacity: 0.4,
            duration: 0.55,
            ease: "power2.inOut",
            onComplete: () => {
              dot.remove();
              gsap.fromTo(
                cartIconRef.current,
                { scale: 1 },
                { scale: 1.25, duration: 0.16, yoyo: true, repeat: 1, ease: "power2.out" }
              );
            },
          });
        }
      }

      showToast(`Added ${product.name} (${selectedSize}) to bag`);
    },
    [gsapEngine, reducedMotion, showToast]
  );

  const updateCartQuantity = useCallback((cartKey, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const updateCartVariant = useCallback((cartKey, field, value) => {
    setCart((prev) =>
      prev.map((item) => (item.cartKey === cartKey ? { ...item, [field]: value } : item))
    );
  }, []);

  const removeFromCart = useCallback(
    (cartKey) => {
      setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
      showToast("Item removed from bag");
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    (productId, productName) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        showToast(exists ? `Removed ${productName} from wishlist` : `Saved ${productName} to wishlist`);
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [showToast]
  );

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.salePrice * item.quantity, 0),
    [cart]
  );

  const value = {
    route,
    routeParams,
    navigate,
    cart,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQuantity,
    updateCartVariant,
    removeFromCart,
    isCartOpen,
    setIsCartOpen,
    cartIconRef,
    wishlist,
    toggleWishlist,
    isSearchOpen,
    setIsSearchOpen,
    whatsappModalProduct,
    setWhatsappModalProduct,
    toast,
    showToast,
    gsapEngine,
    reducedMotion,
    transitionPhase,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/* ============================================================================
   5. SUBTLE DESKTOP CUSTOM CURSOR
   ============================================================================ */

function CustomCursor() {
  const { reducedMotion } = useStore();
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [label, setLabel] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (reducedMotion || window.innerWidth < 1024) return;

    const onMove = (e) => {
      setVisible(true);
      setPos({ x: e.clientX, y: e.clientY });
      const target = e.target?.closest?.("[data-cursor]");
      setLabel(target ? target.getAttribute("data-cursor") : "");
    };
    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [reducedMotion]);

  if (!visible || reducedMotion) return null;

  return (
    <div
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`,
      }}
      className={`hidden lg:flex fixed top-0 left-0 z-[9998] pointer-events-none items-center justify-center rounded-full transition-[width,height,background-color] duration-200 ease-out ${
        label
          ? "w-16 h-16 bg-[#0D0D0D] text-white text-[9px] font-bold tracking-[0.2em] uppercase shadow-lg"
          : "w-3 h-3 bg-[#0D0D0D]/35"
      }`}
    >
      {label}
    </div>
  );
}

/* ============================================================================
   6. STICKY EDITORIAL NAVBAR (Crisp White Theme)
   ============================================================================ */

function Navbar() {
  const {
    route,
    navigate,
    cartCount,
    setIsCartOpen,
    cartIconRef,
    wishlist,
    setIsSearchOpen,
  } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navItems = [
    { label: "MEN", path: "/men" },
    { label: "WOMEN", path: "/women" },
    { label: "SNEAKERS", path: "/sneakers" },
    { label: "BRANDS", path: "/brands" },
    { label: "NEW", path: "/new" },
    { label: "SALE", path: "/sale", accent: true },
  ];

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-400 ${
          scrolled
            ? "bg-white/95 backdrop-blur-md border-b border-[#0D0D0D]/10 py-3 sm:py-3.5 shadow-[0_4px_24px_rgba(0,0,0,0.04)]"
            : "bg-white/90 backdrop-blur-sm py-4 sm:py-5"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 flex items-center justify-between gap-3 sm:gap-4">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate("/")}
            className={`font-display font-extrabold tracking-[0.18em] sm:tracking-[0.22em] uppercase text-[#0D0D0D] transition-all duration-300 shrink-0 ${
              scrolled ? "text-sm sm:text-base md:text-lg" : "text-base sm:text-lg md:text-xl"
            }`}
          >
            {SITE_CONFIG.brandName}
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-8">
            {navItems.map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`relative text-[11px] font-semibold tracking-[0.22em] uppercase transition-colors py-1 ${
                    item.accent
                      ? "text-[#D9381E]"
                      : active
                      ? "text-[#0D0D0D]"
                      : "text-[#0D0D0D]/70 hover:text-[#0D0D0D]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#0D0D0D]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-3 sm:gap-4 md:gap-6 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Open search"
              className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#0D0D0D] hover:opacity-70 transition-opacity"
            >
              <Icons.Search className="w-4 h-4" />
              <span className="hidden sm:inline">SEARCH</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/products", { wishlistOnly: true })}
              aria-label="Open wishlist"
              className="relative p-1 text-[#0D0D0D] hover:opacity-70 transition-opacity"
            >
              <Icons.Heart className="w-4 h-4" filled={wishlist.length > 0} />
              {wishlist.length > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#0D0D0D] text-white text-[9px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </button>

            <button
              ref={cartIconRef}
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Open shopping bag"
              className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#0D0D0D] hover:opacity-70 transition-opacity"
            >
              <Icons.Bag className="w-4 h-4" />
              <span className="hidden sm:inline">CART</span>
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#0D0D0D] text-white text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open mobile menu"
              className="lg:hidden p-1 text-[#0D0D0D]"
            >
              <Icons.Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[110] bg-white flex flex-col p-6 animate-fadeIn lg:hidden">
          <div className="flex items-center justify-between pb-5 border-b border-[#0D0D0D]/10">
            <span className="font-display font-extrabold text-lg tracking-[0.22em] uppercase">
              {SITE_CONFIG.brandName}
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close mobile menu"
              className="p-2"
            >
              <Icons.Close className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center gap-5">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(item.path);
                }}
                className={`text-left font-display font-extrabold text-3xl uppercase tracking-tight ${
                  item.accent ? "text-[#D9381E]" : "text-[#0D0D0D]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="pt-5 border-t border-[#0D0D0D]/10 flex items-center justify-between text-xs tracking-[0.18em] uppercase text-[#63615C]">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/about");
              }}
            >
              About
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/contact");
              }}
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/faq");
              }}
            >
              FAQ
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ============================================================================
   7. CINEMATIC HERO (Responsive Fluid Typography, GSAP Reveal & Mouse Parallax)
   ============================================================================ */

function Hero() {
  const { navigate, gsapEngine, reducedMotion } = useStore();
  const heroRef = useRef(null);
  const imageWrapRef = useRef(null);
  const floatCardRef = useRef(null);
  const headlineRef = useRef(null);

  const spotlightProduct = PRODUCTS[1] || PRODUCTS[0];

  // GSAP Cinematic Entrance Sequence
  useEffect(() => {
    if (!gsapEngine.ready || !gsapEngine.gsap || reducedMotion || !heroRef.current) return;
    const gsap = gsapEngine.gsap;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.fromTo(
        imageWrapRef.current,
        { clipPath: "inset(100% 0% 0% 0%)", scale: 1.08, opacity: 0.2 },
        { clipPath: "inset(0% 0% 0% 0%)", scale: 1, opacity: 1, duration: 1.05 }
      )
        .fromTo(
          ".hero-line",
          { y: 24, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.75, stagger: 0.1, clearProps: "transform,opacity" },
          "-=0.65"
        )
        .fromTo(
          ".hero-fade",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, stagger: 0.08, clearProps: "transform,opacity" },
          "-=0.45"
        )
        .fromTo(
          floatCardRef.current,
          { y: 30, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7, clearProps: "transform,opacity" },
          "-=0.4"
        );
    }, heroRef);

    return () => ctx.revert();
  }, [gsapEngine, reducedMotion]);

  // Subtle Desktop Mouse Parallax
  useEffect(() => {
    if (reducedMotion || window.innerWidth < 1024) return;
    const el = heroRef.current;
    if (!el) return;

    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;

      if (imageWrapRef.current) {
        imageWrapRef.current.style.transform = `translate3d(${nx * -12}px, ${ny * -10}px, 0)`;
      }
      if (floatCardRef.current) {
        floatCardRef.current.style.transform = `translate3d(${nx * 18}px, ${ny * 14}px, 0)`;
      }
      if (headlineRef.current) {
        headlineRef.current.style.transform = `translate3d(${nx * 8}px, ${ny * 6}px, 0)`;
      }
    };

    el.addEventListener("mousemove", onMove, { passive: true });
    return () => el.removeEventListener("mousemove", onMove);
  }, [reducedMotion]);

  return (
    <section
      ref={heroRef}
      className="relative w-full min-h-[92vh] lg:min-h-screen bg-white text-[#0D0D0D] pt-24 sm:pt-28 lg:pt-32 pb-14 sm:pb-16 lg:pb-20 flex flex-col justify-between overflow-x-clip"
    >
      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 md:px-10 my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-12 lg:gap-10 items-center">
          {/* Left Editorial Typography Column */}
          <div
            ref={headlineRef}
            className="lg:col-span-6 xl:col-span-6 min-w-0 transition-transform duration-300 ease-out"
          >
            <div className="hero-fade flex items-center gap-3 mb-5 sm:mb-6">
              <span className="w-6 sm:w-8 h-[1.5px] bg-[#0D0D0D] shrink-0" />
              <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.24em] sm:tracking-[0.28em] uppercase text-[#63615C] whitespace-nowrap">
                CAMPAIGN 01 — SPRING / SUMMER 2026
              </p>
            </div>

            <h1 className="font-display font-extrabold tracking-[-0.02em] leading-[1.02] uppercase text-[#0D0D0D]">
              <span className="hero-line block text-3xl sm:text-4xl lg:text-5xl xl:text-[3.5rem] leading-[1.02] whitespace-nowrap">
                <span>DEFINE</span>
                <span className="font-serif italic font-medium lowercase tracking-normal text-[0.95em] ml-2.5 leading-none">
                  your
                </span>
              </span>
              <span className="hero-line block text-3xl sm:text-4xl lg:text-5xl xl:text-[3.5rem] leading-[1.02] mt-1">
                EVERYDAY
              </span>
              <span className="hero-line block text-outline-dark text-3xl sm:text-4xl lg:text-5xl xl:text-[3.5rem] leading-[1.02] mt-1">
                STYLE.
              </span>
            </h1>

            <p className="hero-fade mt-5 sm:mt-7 text-sm sm:text-base text-[#63615C] max-w-md leading-relaxed">
              Discover fashion that moves with you. Curated global streetwear, architectural
              essentials, and verified sneaker drops—delivered with concierge speed.
            </p>

            {/* Primary CTAs */}
            <div className="hero-fade mt-7 sm:mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 sm:gap-4">
              <button
                type="button"
                data-cursor="SHOP"
                onClick={() => navigate("/products")}
                className="group inline-flex items-center justify-center gap-3 px-7 sm:px-8 py-4 bg-[#0D0D0D] text-white text-[11px] font-bold tracking-[0.22em] uppercase hover:bg-[#222222] transition-colors whitespace-nowrap"
              >
                <span>SHOP NOW</span>
                <Icons.ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = document.getElementById("ad-scroller-section");
                  target?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center justify-center px-7 sm:px-8 py-4 border border-[#0D0D0D]/25 text-[#0D0D0D] text-[11px] font-bold tracking-[0.22em] uppercase hover:border-[#0D0D0D] transition-colors whitespace-nowrap"
              >
                EXPLORE CAMPAIGN
              </button>
            </div>

            {/* Editorial Metrics */}
            <div className="hero-fade mt-10 sm:mt-12 pt-6 sm:pt-7 border-t border-[#0D0D0D]/10 grid grid-cols-3 gap-4 max-w-md">
              <div>
                <p className="font-display font-extrabold text-lg sm:text-xl">100%</p>
                <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-[#63615C] mt-0.5">
                  AUTHENTIC BRANDS
                </p>
              </div>
              <div>
                <p className="font-display font-extrabold text-lg sm:text-xl">24H</p>
                <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-[#63615C] mt-0.5">
                  FAST DISPATCH
                </p>
              </div>
              <div>
                <p className="font-display font-extrabold text-lg sm:text-xl">1-TAP</p>
                <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-[#63615C] mt-0.5">
                  WHATSAPP ORDER
                </p>
              </div>
            </div>
          </div>

          {/* Right Layered Editorial Campaign Visual */}
          <div className="lg:col-span-6 xl:col-span-6 relative flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[540px] lg:max-w-none">
              <div
                ref={imageWrapRef}
                data-cursor="VIEW"
                onClick={() => navigate("/new")}
                className="relative aspect-[4/5] sm:aspect-[4/4.8] w-full overflow-hidden bg-neutral-100 cursor-pointer transition-transform duration-300 ease-out shadow-[0_24px_60px_rgba(0,0,0,0.08)]"
              >
                <img
                  src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=85"
                  alt="Trendy Hubs Spring Summer 2026 Campaign"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />

                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
                  <div>
                    <p className="text-[10px] tracking-[0.24em] uppercase text-white/75">
                      LOOKBOOK
                    </p>
                    <p className="font-display font-bold text-base sm:text-lg tracking-wide uppercase">
                      THE URBAN ARCHIVE
                    </p>
                  </div>
                  <span className="text-[10px] font-mono tracking-[0.2em] px-2.5 py-1 border border-white/40 backdrop-blur-sm whitespace-nowrap">
                    01 / 26
                  </span>
                </div>
              </div>

              {/* Floating Featured Product Card */}
              <button
                ref={floatCardRef}
                type="button"
                data-cursor="SHOP"
                onClick={() => navigate("/product", { id: spotlightProduct.id })}
                className="hidden sm:block absolute -left-6 xl:-left-10 bottom-16 w-44 md:w-48 bg-white p-3 shadow-[0_18px_45px_rgba(0,0,0,0.14)] border border-[#0D0D0D]/10 text-left group transition-transform duration-300 ease-out hover:-translate-y-1"
              >
                <div className="aspect-square overflow-hidden bg-neutral-100 mb-2.5">
                  <img
                    src={spotlightProduct.images[0]}
                    alt={spotlightProduct.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <p className="text-[9px] font-bold tracking-[0.2em] uppercase text-[#63615C]">
                  {spotlightProduct.brand}
                </p>
                <p className="font-display font-bold text-xs text-[#0D0D0D] truncate mt-0.5">
                  {spotlightProduct.name}
                </p>
                <p className="font-display font-bold text-xs text-[#D9381E] mt-1">
                  {formatINR(spotlightProduct.salePrice)}
                </p>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Prompt */}
      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 md:px-10 pt-8 hidden md:flex items-center justify-center gap-4 text-[10px] font-semibold tracking-[0.26em] uppercase text-[#63615C]">
        <span>SCROLL TO DISCOVER</span>
        <span className="w-8 h-[1px] bg-[#0D0D0D]/30" />
      </div>
    </section>
  );
}

/* ============================================================================
   8. MOVING FASHION MARQUEE & 9. BRAND MARQUEE
   ============================================================================ */

function FashionMarquee() {
  const items = [
    "TRENDING NOW",
    "NEW SEASON",
    "TRENDY HUBS",
    "FRESH DROPS",
    "LIMITED EDITION",
    "CURATED ARCHIVE",
  ];
  const repeated = [...items, ...items, ...items, ...items];

  return (
    <div className="w-full bg-[#0D0D0D] text-[#F7F5F0] py-4 overflow-hidden border-y border-[#0D0D0D]">
      <div className="flex w-max marquee-track items-center gap-10">
        {repeated.map((text, idx) => (
          <div key={`${text}-${idx}`} className="flex items-center gap-10 shrink-0">
            <span
              className={`text-xs sm:text-sm tracking-[0.28em] uppercase ${
                idx % 2 === 0
                  ? "font-display font-bold text-[#F7F5F0]"
                  : "font-serif italic text-base text-[#E8C5B0]"
              }`}
            >
              {text}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D9381E]" />
          </div>
        ))}
      </div>
    </div>
  );
}

function BrandMarquee() {
  const { navigate } = useStore();
  const names = BRANDS_LIST.map((b) => b.name);
  const repeated = [...names, ...names, ...names, ...names];

  return (
    <div className="w-full bg-white py-7 overflow-hidden border-b border-[#0D0D0D]/10">
      <div className="flex w-max marquee-track-reverse items-center gap-14">
        {repeated.map((brand, idx) => (
          <button
            key={`${brand}-${idx}`}
            type="button"
            onClick={() => navigate("/brand", { brandName: brand })}
            className="font-display font-extrabold text-2xl sm:text-3xl tracking-[0.14em] uppercase text-[#0D0D0D]/25 hover:text-[#0D0D0D] transition-colors shrink-0"
          >
            {brand}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
   10. AUTO-SWITCHING CAMPAIGN SPOTLIGHT (Interactive Animated Tabs)
   ============================================================================ */

function AdScroller() {
  const { navigate, gsapEngine, reducedMotion } = useStore();
  const contentRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [cycleKey, setCycleKey] = useState(0);

  const handleSelectTab = useCallback((idx) => {
    setActiveIndex(idx);
    setCycleKey((k) => k + 1);
  }, []);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % AD_CAMPAIGNS.length);
    setCycleKey((k) => k + 1);
  }, []);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + AD_CAMPAIGNS.length) % AD_CAMPAIGNS.length);
    setCycleKey((k) => k + 1);
  }, []);

  // Fallback timer when reducedMotion disables CSS progress bar animation
  useEffect(() => {
    if (!reducedMotion || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % AD_CAMPAIGNS.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [reducedMotion, isPaused]);

  // Smooth GSAP staggered content reveal on every tab change
  useEffect(() => {
    if (!gsapEngine.ready || !gsapEngine.gsap || reducedMotion || !contentRef.current) return;
    const ctx = gsapEngine.gsap.context(() => {
      gsapEngine.gsap.fromTo(
        ".ad-stagger",
        { y: 28, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.72,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, contentRef);
    return () => ctx.revert();
  }, [activeIndex, gsapEngine, reducedMotion]);

  const current = AD_CAMPAIGNS[activeIndex];

  return (
    <section
      id="ad-scroller-section"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full min-h-[82vh] lg:min-h-[90vh] bg-[#0D0D0D] text-[#F7F5F0] overflow-hidden flex flex-col"
    >
      {/* Background Cinematic Campaign Images with Smooth Crossfade & Slow Zoom */}
      {AD_CAMPAIGNS.map((ad, idx) => {
        const isActive = idx === activeIndex;
        return (
          <div
            key={ad.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
              isActive
                ? "opacity-100 z-10"
                : "opacity-0 z-0 pointer-events-none"
            }`}
          >
            <img
              src={ad.image}
              alt={ad.title}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
              className={`w-full h-full object-cover object-center brightness-95 contrast-105 transition-transform duration-[5500ms] ease-out ${
                isActive ? "scale-105" : "scale-100"
              }`}
            />
            {/* Balanced editorial scrim: keeps left typography high-contrast while keeping photography vivid */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />
          </div>
        );
      })}

      {/* Campaign Content Layer */}
      <div className="relative z-20 flex-1 max-w-[1440px] w-full mx-auto px-5 md:px-10 pt-24 pb-12 md:pt-28 md:pb-16 flex flex-col justify-between gap-10">
        {/* Top Meta Bar & Controls */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-[#D9381E] animate-pulse" />
            <span className="text-[11px] font-semibold tracking-[0.28em] uppercase text-white/90">
              CAMPAIGN SPOTLIGHT — AD {current.id}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 border border-white/30 bg-black/25 text-[10px] font-semibold tracking-[0.2em] uppercase text-white hover:border-white transition-colors backdrop-blur-sm"
            >
              <span>{isPaused ? "PAUSED" : "AUTO-PLAY"}</span>
            </button>
            <button
              type="button"
              aria-label="Previous campaign"
              onClick={handlePrev}
              className="w-10 h-10 rounded-full border border-white/35 bg-black/25 flex items-center justify-center text-white hover:bg-white hover:text-[#0D0D0D] transition-colors backdrop-blur-sm"
            >
              <Icons.ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next campaign"
              onClick={handleNext}
              className="w-10 h-10 rounded-full border border-white/35 bg-black/25 flex items-center justify-center text-white hover:bg-white hover:text-[#0D0D0D] transition-colors backdrop-blur-sm"
            >
              <Icons.ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Editorial Headline */}
        <div ref={contentRef} key={current.id} className="max-w-3xl my-auto py-4">
          <p className="ad-stagger text-xs md:text-sm font-bold tracking-[0.3em] uppercase text-[#F5D6C3] drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] mb-4">
            {current.eyebrow}
          </p>
          <h2 className="ad-stagger font-display font-extrabold text-4xl sm:text-6xl lg:text-7xl xl:text-8xl leading-[0.95] tracking-[-0.02em] uppercase text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)]">
            {current.title}
          </h2>
          <p className="ad-stagger mt-5 text-sm md:text-lg text-white/95 max-w-xl leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)]">
            {current.subtitle}
          </p>
          <div className="ad-stagger mt-8 flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate(current.route)}
              data-cursor="SHOP"
              className="group inline-flex items-center gap-3 px-8 py-4 bg-white text-[#0D0D0D] text-xs font-bold tracking-[0.2em] uppercase hover:bg-[#F7F5F0] transition-all whitespace-nowrap shadow-lg"
            >
              <span>{current.cta}</span>
              <Icons.ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </div>

        {/* Interactive Auto-Switching Campaign Tabs */}
        <div
          role="tablist"
          aria-label="Campaign spotlight tabs"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 pt-4 border-t border-white/15"
        >
          {AD_CAMPAIGNS.map((ad, idx) => {
            const isActive = idx === activeIndex;
            const isCompleted = idx < activeIndex;
            return (
              <button
                key={ad.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => handleSelectTab(idx)}
                className={`group text-left pt-3 pb-2 transition-opacity duration-300 ${
                  isActive ? "opacity-100" : "opacity-50 hover:opacity-85"
                }`}
              >
                {/* Live Synced Progress Rail */}
                <div className="w-full h-[2px] bg-white/20 overflow-hidden mb-3">
                  {isActive && !reducedMotion ? (
                    <div
                      key={`${activeIndex}-${cycleKey}`}
                      onAnimationEnd={handleNext}
                      style={{
                        animationPlayState: isPaused ? "paused" : "running",
                      }}
                      className="h-full w-full bg-[#F7F5F0] origin-left animate-tabProgress"
                    />
                  ) : (
                    <div
                      className={`h-full bg-[#F7F5F0] transition-all duration-300 ${
                        isActive || isCompleted ? "w-full" : "w-0"
                      }`}
                    />
                  )}
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-[0.2em] text-[#E8C5B0]">
                    {ad.id}
                  </span>
                  <span className="text-[10px] tracking-[0.18em] uppercase text-white/55 truncate">
                    {ad.eyebrow.split("—")[0].trim()}
                  </span>
                </div>
                <p className="font-display font-bold text-sm md:text-base tracking-wide uppercase text-white mt-1 truncate">
                  {ad.title}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   11. EDITORIAL CATEGORY SHOWCASE (Asymmetric Magazine Grid)
   ============================================================================ */

function CategoryShowcase() {
  const { navigate, gsapEngine, reducedMotion } = useStore();
  const sectionRef = useRef(null);

  useEffect(() => {
    if (!gsapEngine.ready || !gsapEngine.ScrollTrigger || reducedMotion) return;
    const ctx = gsapEngine.gsap.context(() => {
      gsapEngine.gsap.fromTo(
        ".cat-editorial-card",
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 78%",
          },
        }
      );
    }, sectionRef);
    return () => ctx.revert();
  }, [gsapEngine, reducedMotion]);

  return (
    <section ref={sectionRef} className="py-20 md:py-28 bg-white">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 md:mb-16">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#63615C] mb-3">
              CURATED DEPARTMENTS
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-5xl md:text-6xl tracking-tight uppercase leading-[0.95]">
              SHOP BY{" "}
              <span className="font-serif italic font-normal lowercase">silhouette</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate("/products")}
            className="self-start md:self-auto inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase border-b border-[#0D0D0D] pb-1.5 hover:opacity-70 transition-opacity"
          >
            <span>VIEW ALL CATEGORIES</span>
            <Icons.ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6">
          {EDITORIAL_CATEGORIES.map((cat) => (
            <button
              key={cat.name}
              type="button"
              data-cursor="EXPLORE"
              onClick={() =>
                navigate(
                  cat.route,
                  cat.filterCategory ? { category: cat.filterCategory } : {}
                )
              }
              className={`cat-editorial-card group relative overflow-hidden bg-[#EAE6DF] text-left ${cat.span} ${cat.height}`}
            >
              <img
                src={cat.image}
                alt={cat.name}
                loading="lazy"
                className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent transition-opacity duration-500 group-hover:from-black/85" />
              <div className="absolute top-5 left-5 right-5 flex items-center justify-between text-[#F7F5F0]/80">
                <span className="text-[10px] tracking-[0.24em] uppercase">{cat.count}</span>
                <span className="w-9 h-9 rounded-full border border-white/30 flex items-center justify-center backdrop-blur-sm transition-transform duration-300 group-hover:rotate-45 group-hover:bg-white group-hover:text-[#0D0D0D]">
                  <Icons.ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
              <div className="absolute bottom-6 left-6 right-6 text-[#F7F5F0]">
                <p className="text-[11px] tracking-[0.2em] uppercase text-white/75 mb-1">
                  {cat.subtitle}
                </p>
                <h3 className="font-display font-extrabold text-3xl md:text-4xl tracking-tight">
                  {cat.name}
                </h3>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   12. REUSABLE LUXURY PRODUCT CARD (Hover Image Swap, Quick Add, WhatsApp)
   ============================================================================ */

function ProductCard({ product, large = false }) {
  const { navigate, addToCart, wishlist, toggleWishlist, setWhatsappModalProduct } = useStore();
  const [hovered, setHovered] = useState(false);
  const isWishlisted = wishlist.includes(product.id);
  const secondaryImage = product.images[1] || product.images[0];

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col bg-transparent"
    >
      {/* Image Container */}
      <div
        data-cursor="EXPLORE"
        onClick={() => navigate("/product", { id: product.id })}
        className={`relative w-full overflow-hidden bg-[#EAE6DF] cursor-pointer ${
          large ? "aspect-[4/5] md:aspect-[3/4]" : "aspect-[3/4]"
        }`}
      >
        {/* Primary Image */}
        <img
          src={product.images[0]}
          alt={`${product.brand} ${product.name}`}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
          className={`w-full h-full object-cover object-center transition-all duration-700 ease-out ${
            hovered ? "scale-105 opacity-0" : "scale-100 opacity-100"
          }`}
        />
        {/* Secondary Image on Hover */}
        <img
          src={secondaryImage}
          alt={`${product.brand} ${product.name} alternate view`}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ease-out ${
            hovered ? "scale-105 opacity-100" : "scale-100 opacity-0"
          }`}
        />

        {/* Top Badges & Wishlist */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-start justify-between z-10">
          <div className="flex flex-col gap-1.5">
            {product.badge && (
              <span className="inline-block bg-[#0D0D0D] text-[#F7F5F0] text-[10px] font-semibold tracking-[0.18em] uppercase px-2.5 py-1">
                {product.badge}
              </span>
            )}
            {product.discount > 0 && (
              <span className="inline-block bg-[#D9381E] text-white text-[10px] font-bold tracking-[0.14em] uppercase px-2.5 py-0.5 w-fit">
                {product.discount}% OFF
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id, product.name);
            }}
            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-300 ${
              isWishlisted
                ? "bg-[#0D0D0D] text-[#F7F5F0] scale-105"
                : "bg-[#F7F5F0]/85 text-[#0D0D0D] hover:bg-[#0D0D0D] hover:text-[#F7F5F0]"
            }`}
          >
            <Icons.Heart className="w-4 h-4" filled={isWishlisted} />
          </button>
        </div>

        {/* Slide-Up Quick Action Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-3 bottom-3 z-10 flex flex-col gap-2 transition-all duration-400 lg:translate-y-4 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100"
        >
          <button
            type="button"
            onClick={(e) => addToCart(product, { size: product.sizes[0] }, e)}
            className="w-full py-2.5 px-3 bg-[#0D0D0D]/95 text-[#F7F5F0] text-[10px] font-bold tracking-[0.2em] uppercase hover:bg-[#0D0D0D] transition-colors backdrop-blur-sm"
          >
            + QUICK ADD ({product.sizes[0]})
          </button>
        </div>
      </div>

      {/* Product Metadata */}
      <div className="pt-4 flex flex-col flex-1 justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#63615C]">
              {product.brand}
            </span>
            <div className="flex items-center gap-1">
              {product.colors.slice(0, 3).map((c) => (
                <span
                  key={c.name}
                  title={c.name}
                  style={{ backgroundColor: c.hex }}
                  className="w-2.5 h-2.5 rounded-full border border-[#0D0D0D]/20"
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/product", { id: product.id })}
            className="mt-1 text-left font-display font-bold text-base md:text-lg text-[#0D0D0D] group-hover:underline underline-offset-4 line-clamp-1"
          >
            {product.name}
          </button>

          <p className="mt-1 text-xs text-[#63615C] line-clamp-1">{product.description}</p>
        </div>

        <div className="mt-3 pt-3 border-t border-[#0D0D0D]/10 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-display font-bold text-base text-[#0D0D0D]">
              {formatINR(product.salePrice)}
            </span>
            {product.price > product.salePrice && (
              <span className="text-xs text-[#63615C] line-through">
                {formatINR(product.price)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setWhatsappModalProduct(product)}
            className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-[#128C7E] hover:text-[#0D0D0D] transition-colors py-1"
          >
            <Icons.WhatsApp className="w-3.5 h-3.5" />
            <span>BUY ON WHATSAPP</span>
          </button>
        </div>
      </div>
    </article>
  );
}

/* ============================================================================
   13. FEATURED PRODUCTS — "THE LATEST DROP" (Asymmetric Editorial Showcase)
   ============================================================================ */

function FeaturedDrop() {
  const { navigate, gsapEngine, reducedMotion } = useStore();
  const ref = useRef(null);
  const featured = PRODUCTS.filter((p) => p.featured);
  const heroProduct = featured[0];
  const supporting = featured.slice(1, 4);

  useEffect(() => {
    if (!gsapEngine.ready || !gsapEngine.ScrollTrigger || reducedMotion) return;
    const ctx = gsapEngine.gsap.context(() => {
      gsapEngine.gsap.fromTo(
        ".drop-reveal",
        { y: 45, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.14,
          ease: "power3.out",
          scrollTrigger: { trigger: ref.current, start: "top 75%" },
        }
      );
    }, ref);
    return () => ctx.revert();
  }, [gsapEngine, reducedMotion]);

  return (
    <section ref={ref} className="py-20 md:py-28 bg-neutral-50 border-y border-[#0D0D0D]/10">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#D9381E] mb-3">
              FRESHLY CURATED
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-5xl md:text-6xl uppercase tracking-tight leading-[0.95]">
              THE LATEST DROP
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate("/new")}
            className="self-start md:self-auto inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase border-b border-[#0D0D0D] pb-1.5 hover:opacity-70"
          >
            <span>EXPLORE NEW ARRIVALS</span>
            <Icons.ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Oversized Spotlight Product */}
          <div className="drop-reveal lg:col-span-5">
            <ProductCard product={heroProduct} large />
          </div>

          {/* Supporting Staggered Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:mt-14">
            {supporting.map((p) => (
              <div key={p.id} className="drop-reveal">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   14. HORIZONTAL PRODUCT RAIL (Independent Smooth Auto-Gliding Runway Rail)
   ============================================================================ */

function HorizontalProductScroll() {
  const { navigate, reducedMotion } = useStore();
  const trackRef = useRef(null);
  const isDraggingRef = useRef(false);
  const draggedRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const isPausedRef = useRef(false);
  const manualScrollTimerRef = useRef(null);

  const [isPaused, setIsPaused] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const items = useMemo(() => PRODUCTS.filter((p) => p.horizontal), []);
  // Duplicate items once for a seamless, infinite continuous auto-glide
  const railItems = useMemo(() => [...items, ...items], [items]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const halfWidth = el.scrollWidth / 2;
    if (halfWidth <= 0) {
      setScrollProgress(0);
      return;
    }
    const normalized = ((el.scrollLeft % halfWidth) + halfWidth) % halfWidth;
    setScrollProgress(Math.min(100, Math.max(0, (normalized / halfWidth) * 100)));
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState);
    return () => window.removeEventListener("resize", updateScrollState);
  }, [updateScrollState]);

  // Continuous 60fps time-normalized silky smooth auto-glide
  useEffect(() => {
    if (reducedMotion) return;
    let rafId = null;
    let lastTime = performance.now();
    let carry = 0;
    const speedPxPerSec = 52;

    const tick = (now) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;

      const el = trackRef.current;
      if (el && !isPausedRef.current && !isDraggingRef.current && !manualScrollTimerRef.current) {
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > 0) {
          carry += (speedPxPerSec * dt) / 1000;
          const wholePx = Math.floor(carry);
          if (wholePx >= 1) {
            carry -= wholePx;
            el.scrollLeft += wholePx;
            if (el.scrollLeft >= halfWidth) {
              el.scrollLeft -= halfWidth;
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const scrollByStep = useCallback((direction) => {
    const el = trackRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width || 360;
    const step = cardWidth + 24;
    const halfWidth = el.scrollWidth / 2;

    // Briefly pause rAF auto-glide while smooth button scroll finishes
    if (manualScrollTimerRef.current) clearTimeout(manualScrollTimerRef.current);
    manualScrollTimerRef.current = setTimeout(() => {
      manualScrollTimerRef.current = null;
    }, 520);

    if (direction < 0 && el.scrollLeft < step && halfWidth > 0) {
      el.scrollLeft += halfWidth;
    } else if (direction > 0 && el.scrollLeft >= halfWidth && halfWidth > 0) {
      el.scrollLeft -= halfWidth;
    }

    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }, []);

  // Desktop click-and-drag horizontal scrolling
  const handleMouseDown = (e) => {
    const el = trackRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    draggedRef.current = false;
    startXRef.current = e.pageX - el.offsetLeft;
    startScrollLeftRef.current = el.scrollLeft;
  };

  const handleMouseMove = (e) => {
    if (!isDraggingRef.current || !trackRef.current) return;
    const el = trackRef.current;
    const x = e.pageX - el.offsetLeft;
    const walk = (x - startXRef.current) * 1.15;
    if (Math.abs(walk) > 6) {
      draggedRef.current = true;
      e.preventDefault();
    }
    el.scrollLeft = startScrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    isDraggingRef.current = false;
  };

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        setIsPaused(false);
        handleMouseUpOrLeave();
      }}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      className="relative w-full bg-[#0D0D0D] text-[#F7F5F0] py-20 md:py-24 overflow-hidden"
    >
      <div className="max-w-[1440px] w-full mx-auto px-5 md:px-10 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#E8C5B0] mb-2">
            THE RUNWAY RAIL — DRAG OR EXPLORE
          </p>
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl md:text-6xl uppercase tracking-tight">
            CAPSULE <span className="font-serif italic font-normal lowercase">collection</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Scroll runway rail left"
              onClick={() => scrollByStep(-1)}
              className="w-10 h-10 rounded-full border border-white/25 flex items-center justify-center text-white hover:bg-white hover:text-[#0D0D0D] transition-colors"
            >
              <Icons.ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Scroll runway rail right"
              onClick={() => scrollByStep(1)}
              className="w-10 h-10 rounded-full border border-white/25 flex items-center justify-center text-white hover:bg-white hover:text-[#0D0D0D] transition-colors"
            >
              <Icons.ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate("/products")}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase text-[#F7F5F0]/80 hover:text-white border-b border-white/30 pb-1"
          >
            <span>ALL {PRODUCTS.length} PIECES</span>
            <Icons.ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Seamless Continuous Horizontal Track */}
      <div
        ref={trackRef}
        onScroll={updateScrollState}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        className="flex gap-6 px-5 md:px-10 overflow-x-auto no-scrollbar pb-4 cursor-grab active:cursor-grabbing select-none"
      >
        {railItems.map((product, index) => {
          const displayNum = (index % items.length) + 1;
          return (
            <div
              key={`${product.id}-${index}`}
              data-cursor="DRAG"
              onClick={() => {
                if (draggedRef.current) return;
                navigate("/product", { id: product.id });
              }}
              className="shrink-0 w-[78vw] sm:w-[320px] md:w-[360px] group cursor-pointer"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-[#1A1A1A]">
                <img
                  src={product.images[0]}
                  alt={product.name}
                  loading="lazy"
                  draggable={false}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <span className="absolute top-4 left-4 text-[10px] font-bold tracking-[0.22em] bg-[#0D0D0D]/80 text-[#F7F5F0] px-2.5 py-1 backdrop-blur-sm">
                  0{displayNum}
                </span>
                <span className="absolute bottom-4 right-4 text-[10px] font-bold tracking-[0.16em] bg-[#F7F5F0] text-[#0D0D0D] px-3 py-1.5">
                  {formatINR(product.salePrice)}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div className="min-w-0 pr-3">
                  <p className="text-[10px] tracking-[0.22em] uppercase text-white/50">
                    {product.brand}
                  </p>
                  <h3 className="font-display font-bold text-lg text-[#F7F5F0] mt-0.5 truncate group-hover:text-[#E8C5B0] transition-colors">
                    {product.name}
                  </h3>
                </div>
                <Icons.ArrowUpRight className="w-5 h-5 shrink-0 text-white/50 group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Horizontal Progress Bar */}
      <div className="max-w-[1440px] w-full mx-auto px-5 md:px-10 mt-6 flex items-center gap-4">
        <div className="flex-1 h-[2px] bg-white/15 overflow-hidden">
          <div
            style={{ width: `${Math.max(8, scrollProgress)}%` }}
            className="h-full bg-[#F7F5F0] transition-[width] duration-150 ease-linear"
          />
        </div>
        <span className="text-[10px] font-mono tracking-[0.2em] uppercase text-white/60">
          {isPaused ? "PAUSED" : "SMOOTH GLIDE"}
        </span>
      </div>
    </section>
  );
}

/* ============================================================================
   15. TRENDING NOW — ASYMMETRIC EDITORIAL COMPOSITION
   ============================================================================ */

function TrendingNow() {
  const { navigate } = useStore();
  const trending = PRODUCTS.filter((p) => p.trending).slice(0, 5);

  return (
    <section className="py-20 md:py-28 bg-white">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#63615C] mb-3">
              MOST COVETED THIS WEEK
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-5xl md:text-6xl uppercase tracking-tight">
              TRENDING NOW
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate("/products")}
            className="self-start md:self-auto text-xs font-semibold tracking-[0.2em] uppercase border-b border-[#0D0D0D] pb-1.5"
          >
            SHOP ALL TRENDING
          </button>
        </div>

        {/* Deliberately Asymmetric 12-Col Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5">
            <ProductCard product={trending[0]} large />
          </div>
          <div className="md:col-span-4 md:mt-16">
            <ProductCard product={trending[1]} />
          </div>
          <div className="md:col-span-3">
            <ProductCard product={trending[2]} />
          </div>
          <div className="md:col-span-4 md:col-start-2">
            <ProductCard product={trending[3]} />
          </div>
          <div className="md:col-span-5 md:col-start-7 md:-mt-12">
            <ProductCard product={trending[4]} large />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   16. INTERACTIVE "WHY TRENDY HUBS" & "HOW IT WORKS" STORYTELLING
   ============================================================================ */

function WhyTrendyHubs() {
  const [activePillar, setActivePillar] = useState(0);
  const pillars = [
    {
      word: "CURATED",
      desc: "Every piece is hand-selected by fashion editors—zero clutter, only high-impact silhouettes.",
    },
    {
      word: "AUTHENTIC",
      desc: "100% genuine global labels sourced from authorized partners with multi-step verification.",
    },
    {
      word: "EASY",
      desc: "Instant 1-tap WhatsApp concierge ordering with live sizing guidance and COD support.",
    },
    {
      word: "TRENDY",
      desc: "Weekly capsule drops designed to keep your everyday rotation ahead of the curve.",
    },
  ];

  return (
    <section className="py-24 md:py-32 bg-[#0D0D0D] text-[#F7F5F0]">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 flex flex-col gap-3">
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#E8C5B0] mb-4">
            WHY TRENDY HUBS
          </p>
          {pillars.map((item, idx) => {
            const isActive = idx === activePillar;
            return (
              <button
                key={item.word}
                type="button"
                onMouseEnter={() => setActivePillar(idx)}
                onClick={() => setActivePillar(idx)}
                className="text-left group flex items-center gap-5 py-2 border-b border-white/10"
              >
                <span className="text-xs font-mono text-white/40">0{idx + 1}</span>
                <span
                  className={`font-display font-extrabold text-4xl sm:text-6xl md:text-7xl tracking-tight transition-all duration-500 ${
                    isActive
                      ? "text-[#F7F5F0] translate-x-3"
                      : "text-white/20 hover:text-white/50"
                  }`}
                >
                  {item.word}
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-5 lg:pl-8">
          <div className="p-8 md:p-10 border border-white/15 bg-white/[0.03] backdrop-blur-sm">
            <span className="text-xs tracking-[0.24em] uppercase text-[#D9381E] font-bold">
              PILLAR 0{activePillar + 1}
            </span>
            <h3 className="font-display text-3xl font-bold mt-3">{pillars[activePillar].word}</h3>
            <p className="mt-4 text-base text-white/75 leading-relaxed">
              {pillars[activePillar].desc}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { num: "01", title: "DISCOVER", text: "Explore editorial drops & global labels." },
    { num: "02", title: "SELECT", text: "Pick your silhouette, size & colorway." },
    { num: "03", title: "ADD TO CART", text: "Build your complete outfit in one bag." },
    { num: "04", title: "ORDER", text: "Enter your delivery details in seconds." },
    { num: "05", title: "WHATSAPP", text: "Confirm directly with our live concierge." },
  ];

  return (
    <section className="py-20 md:py-28 bg-white border-b border-[#0D0D0D]/10">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <div className="mb-14">
          <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#63615C] mb-3">
            SEAMLESS CONCIERGE FLOW
          </p>
          <h2 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight">
            HOW IT WORKS
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {steps.map((step) => (
            <div
              key={step.num}
              className="group relative p-6 border border-[#0D0D0D]/15 bg-white hover:bg-[#0D0D0D] hover:text-white transition-colors duration-400"
            >
              <span className="font-display text-3xl font-extrabold text-[#D9381E]">
                {step.num}
              </span>
              <h3 className="font-display text-lg font-bold tracking-[0.12em] uppercase mt-6">
                {step.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed opacity-75">{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   17. IMMERSIVE BRAND SHOWCASE (Hover Reveal Imagery)
   ============================================================================ */

function BrandShowcase() {
  const { navigate } = useStore();
  const [hoveredBrand, setHoveredBrand] = useState(BRANDS_LIST[0]);

  return (
    <section className="py-20 md:py-28 bg-white">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <div className="flex items-end justify-between mb-12">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#63615C] mb-3">
              HOUSE OF LABELS
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-5xl md:text-6xl uppercase tracking-tight">
              OUR BRANDS
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate("/brands")}
            className="text-xs font-semibold tracking-[0.2em] uppercase border-b border-[#0D0D0D] pb-1"
          >
            EXPLORE DIRECTORY
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 divide-y divide-[#0D0D0D]/15 border-y border-[#0D0D0D]/15">
            {BRANDS_LIST.map((b) => {
              const active = hoveredBrand.name === b.name;
              return (
                <button
                  key={b.name}
                  type="button"
                  data-cursor="SHOP"
                  onMouseEnter={() => setHoveredBrand(b)}
                  onClick={() => navigate("/brand", { brandName: b.name })}
                  className="w-full py-5 flex items-center justify-between text-left group"
                >
                  <div className="flex items-baseline gap-4">
                    <span
                      className={`font-display font-extrabold text-2xl sm:text-4xl uppercase transition-transform duration-300 ${
                        active ? "translate-x-2 text-[#0D0D0D]" : "text-[#0D0D0D]/55"
                      }`}
                    >
                      {b.name}
                    </span>
                    <span className="hidden sm:inline text-[10px] tracking-[0.2em] uppercase text-[#63615C]">
                      {b.origin}
                    </span>
                  </div>
                  <Icons.ArrowUpRight
                    className={`w-5 h-5 transition-transform duration-300 ${
                      active ? "translate-x-1 -translate-y-1 text-[#0D0D0D]" : "text-[#0D0D0D]/30"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden bg-[#EAE6DF]">
              <img
                key={hoveredBrand.name}
                src={hoveredBrand.image}
                alt={hoveredBrand.name}
                className="w-full h-full object-cover animate-fadeIn"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-[#F7F5F0]">
                <p className="text-[10px] tracking-[0.24em] uppercase opacity-80">
                  {hoveredBrand.origin}
                </p>
                <p className="font-display text-2xl font-bold mt-1">{hoveredBrand.name}</p>
                <p className="text-xs text-white/80 mt-2">{hoveredBrand.tagline}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   18. PROMOTIONAL EDITORIAL BANNER (Parallax)
   ============================================================================ */

function EditorialBanner() {
  const { navigate } = useStore();
  return (
    <section className="relative w-full min-h-[72vh] flex items-center justify-center overflow-hidden bg-[#0D0D0D] text-[#F7F5F0]">
      <img
        src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1800&q=80"
        alt="Your Next Look Starts Here"
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover opacity-50 scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D]/80 via-[#0D0D0D]/30 to-[#0D0D0D]/60" />

      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center py-20">
        <p className="text-[11px] font-semibold tracking-[0.32em] uppercase text-[#E8C5B0] mb-5">
          TRENDY HUBS ARCHIVE
        </p>
        <h2 className="font-display font-extrabold text-4xl sm:text-6xl md:text-7xl leading-[0.95] tracking-tight uppercase">
          YOUR NEXT LOOK STARTS HERE.
        </h2>
        <p className="mt-6 text-sm md:text-base text-white/80 max-w-lg mx-auto">
          Elevate your daily uniform with timeless cuts, bold footwear, and effortless concierge
          checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate("/products")}
          data-cursor="SHOP"
          className="mt-9 inline-flex items-center gap-3 px-9 py-4 bg-[#F7F5F0] text-[#0D0D0D] text-xs font-bold tracking-[0.22em] uppercase hover:bg-white transition-all"
        >
          <span>EXPLORE COLLECTION</span>
          <Icons.ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}

/* ============================================================================
   19. TESTIMONIALS, ANIMATED FAQ & NEWSLETTER
   ============================================================================ */

function TestimonialsSection() {
  const [index, setIndex] = useState(0);
  const current = TESTIMONIALS[index];

  return (
    <section className="py-20 md:py-28 bg-white border-b border-[#0D0D0D]/10">
      <div className="max-w-4xl mx-auto px-5 md:px-10 text-center">
        <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#63615C] mb-6">
          COMMUNITY VOICES
        </p>

        <div className="flex justify-center gap-1 text-[#0D0D0D] mb-6">
          {Array.from({ length: current.rating }).map((_, i) => (
            <Icons.Star key={i} className="w-4 h-4" />
          ))}
        </div>

        <blockquote
          key={index}
          className="font-serif italic text-2xl sm:text-3xl md:text-4xl leading-snug text-[#0D0D0D] animate-fadeIn"
        >
          “{current.quote}”
        </blockquote>

        <div className="mt-8">
          <p className="font-display font-bold text-sm tracking-[0.18em] uppercase">
            {current.name} — {current.location}
          </p>
          <p className="text-xs text-[#63615C] mt-1">Verified Purchase: {current.item}</p>
        </div>

        <div className="mt-10 flex items-center justify-center gap-4">
          <button
            type="button"
            aria-label="Previous review"
            onClick={() => setIndex((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
            className="w-11 h-11 rounded-full border border-[#0D0D0D]/25 flex items-center justify-center hover:bg-[#0D0D0D] hover:text-[#F7F5F0] transition-colors"
          >
            <Icons.ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono tracking-widest text-[#63615C]">
            0{index + 1} / 0{TESTIMONIALS.length}
          </span>
          <button
            type="button"
            aria-label="Next review"
            onClick={() => setIndex((i) => (i + 1) % TESTIMONIALS.length)}
            className="w-11 h-11 rounded-full border border-[#0D0D0D]/25 flex items-center justify-center hover:bg-[#0D0D0D] hover:text-[#F7F5F0] transition-colors"
          >
            <Icons.ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

function FAQSection() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section className="py-20 md:py-28 bg-white">
      <div className="max-w-4xl mx-auto px-5 md:px-10">
        <div className="mb-12">
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#63615C] mb-3">
            CONCIERGE GUIDE
          </p>
          <h2 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight">
            FREQUENTLY ASKED
          </h2>
        </div>

        <div className="divide-y divide-[#0D0D0D]/15 border-y border-[#0D0D0D]/15">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="py-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-display font-bold text-base sm:text-lg text-[#0D0D0D]">
                    {item.q}
                  </span>
                  <span
                    className={`shrink-0 w-8 h-8 rounded-full border border-[#0D0D0D]/20 flex items-center justify-center transition-transform duration-300 ${
                      isOpen ? "rotate-45 bg-[#0D0D0D] text-[#F7F5F0]" : ""
                    }`}
                  >
                    <Icons.Plus className="w-4 h-4" />
                  </span>
                </button>
                <div
                  className={`grid transition-all duration-300 ease-out ${
                    isOpen ? "grid-rows-[1fr] opacity-100 mt-3" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="text-sm text-[#63615C] leading-relaxed pr-8">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function NewsletterSection() {
  const { showToast } = useStore();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast("Please enter a valid email address.");
      return;
    }
    setSubscribed(true);
    setEmail("");
    showToast("Welcome to the Trendy Hubs inner circle.");
  };

  return (
    <section className="py-20 md:py-28 bg-neutral-50 border-t border-[#0D0D0D]/10">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#63615C] mb-3">
            EARLY ACCESS & PRIVATE DROPS
          </p>
          <h2 className="font-display font-extrabold text-4xl sm:text-6xl md:text-7xl tracking-tight uppercase leading-[0.95]">
            STAY IN THE LOOP.
          </h2>
        </div>

        <div className="lg:col-span-5">
          {subscribed ? (
            <div className="p-6 border border-[#0D0D0D]/20 bg-[#F7F5F0] flex items-center gap-3">
              <Icons.Check className="w-5 h-5 text-[#128C7E]" />
              <p className="text-sm font-medium">
                You’re on the list. Expect curated drop alerts—never spam.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                aria-label="Email address"
                className="flex-1 bg-transparent border-b border-[#0D0D0D] py-3.5 px-1 text-sm focus:outline-none placeholder:text-[#63615C]"
              />
              <button
                type="submit"
                className="px-7 py-3.5 bg-[#0D0D0D] text-[#F7F5F0] text-xs font-bold tracking-[0.2em] uppercase hover:opacity-85 transition-opacity"
              >
                JOIN LIST
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   20. ARCHITECTURAL FOOTER
   ============================================================================ */

function Footer() {
  const { navigate } = useStore();
  return (
    <footer className="bg-[#0D0D0D] text-[#F7F5F0] pt-20 pb-10">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-16 border-b border-white/10">
          <div className="md:col-span-5">
            <h3 className="font-display font-extrabold text-2xl tracking-[0.22em] uppercase">
              {SITE_CONFIG.brandName}
            </h3>
            <p className="mt-4 text-sm text-white/60 max-w-sm leading-relaxed">
              Next-generation fashion platform blending editorial curation with instant WhatsApp
              concierge shopping across India.
            </p>
            <p className="mt-6 text-xs tracking-[0.18em] uppercase text-white/40">
              {SITE_CONFIG.supportEmail}
            </p>
          </div>

          <div className="md:col-span-2">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-white/40 mb-4">
              SHOP
            </p>
            <ul className="space-y-3 text-sm text-white/80">
              {[
                ["Men", "/men"],
                ["Women", "/women"],
                ["Sneakers", "/sneakers"],
                ["New Arrivals", "/new"],
                ["Sale", "/sale"],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => navigate(path)}
                    className="hover:text-white transition-colors"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-white/40 mb-4">
              INFORMATION
            </p>
            <ul className="space-y-3 text-sm text-white/80">
              {[
                ["About Trendy Hubs", "/about"],
                ["Contact Concierge", "/contact"],
                ["FAQ", "/faq"],
                ["Brands Directory", "/brands"],
                ["Shopping Bag", "/cart"],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => navigate(path)}
                    className="hover:text-white transition-colors"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="text-[11px] font-bold tracking-[0.24em] uppercase text-white/40 mb-4">
              SOCIAL
            </p>
            <ul className="space-y-3 text-sm text-white/80">
              {["Instagram", "Facebook", "YouTube"].map((social) => (
                <li key={social}>
                  <a
                    href="#top"
                    onClick={(e) => {
                      e.preventDefault();
                      openWhatsAppWithMessage("Hi Trendy Hubs! Connecting from your website.");
                    }}
                    className="hover:text-white transition-colors inline-flex items-center gap-1"
                  >
                    <span>{social}</span>
                    <Icons.ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Oversized Editorial Footer Wordmark */}
        <div className="py-10 overflow-hidden">
          <p className="font-display font-extrabold text-[11.5vw] leading-none tracking-[-0.03em] text-white/[0.08] select-none text-center">
            TRENDY HUBS
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] tracking-[0.16em] uppercase text-white/45 pt-4 border-t border-white/10">
          <p>© 2026 {SITE_CONFIG.brandName}. ALL RIGHTS RESERVED.</p>
          <p>DESIGNED FOR THE NEXT GENERATION OF FASHION</p>
        </div>
      </div>
    </footer>
  );
}

/* ============================================================================
   21. PRODUCT LISTING PAGE (Desktop Sidebar + Mobile Animated Filter Drawer)
   ============================================================================ */

function ProductListingPage({ preset = {} }) {
  const { navigate, routeParams, wishlist } = useStore();

  const [selectedGender, setSelectedGender] = useState(preset.gender || "All");
  const [selectedCategory, setSelectedCategory] = useState(
    preset.category || routeParams.category || "All"
  );
  const [selectedBrand, setSelectedBrand] = useState(
    preset.brand || routeParams.brandName || "All"
  );
  const [selectedSize, setSelectedSize] = useState("All");
  const [maxPrice, setMaxPrice] = useState(15000);
  const [sortBy, setSortBy] = useState("featured");
  const [onlySale, setOnlySale] = useState(Boolean(preset.saleOnly));
  const [onlyNew, setOnlyNew] = useState(Boolean(preset.newOnly));
  const [onlyWishlist, setOnlyWishlist] = useState(Boolean(routeParams.wishlistOnly));
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Sync presets when navigating between /men, /women, /sneakers, /brand, etc.
  useEffect(() => {
    setSelectedGender(preset.gender || "All");
    setSelectedCategory(preset.category || routeParams.category || "All");
    setSelectedBrand(preset.brand || routeParams.brandName || "All");
    setOnlySale(Boolean(preset.saleOnly));
    setOnlyNew(Boolean(preset.newOnly));
    setOnlyWishlist(Boolean(routeParams.wishlistOnly));
    setSelectedSize("All");
  }, [preset.gender, preset.category, preset.brand, preset.saleOnly, preset.newOnly, routeParams]);

  const filteredProducts = useMemo(() => {
    let list = [...PRODUCTS];

    if (onlyWishlist) list = list.filter((p) => wishlist.includes(p.id));
    if (onlySale) list = list.filter((p) => p.discount >= 25);
    if (onlyNew) list = list.filter((p) => p.isNew);
    if (selectedGender !== "All") {
      list = list.filter((p) => p.gender === selectedGender || p.gender === "Unisex");
    }
    if (selectedCategory !== "All") {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (selectedBrand !== "All") {
      list = list.filter((p) => p.brand.toLowerCase() === selectedBrand.toLowerCase());
    }
    if (selectedSize !== "All") {
      list = list.filter((p) => p.sizes.includes(selectedSize));
    }
    list = list.filter((p) => p.salePrice <= maxPrice);

    if (sortBy === "price-asc") list.sort((a, b) => a.salePrice - b.salePrice);
    if (sortBy === "price-desc") list.sort((a, b) => b.salePrice - a.salePrice);
    if (sortBy === "discount") list.sort((a, b) => b.discount - a.discount);

    return list;
  }, [
    selectedGender,
    selectedCategory,
    selectedBrand,
    selectedSize,
    maxPrice,
    sortBy,
    onlySale,
    onlyNew,
    onlyWishlist,
    wishlist,
  ]);

  const resetFilters = () => {
    setSelectedGender("All");
    setSelectedCategory("All");
    setSelectedBrand("All");
    setSelectedSize("All");
    setMaxPrice(15000);
    setOnlySale(false);
    setOnlyNew(false);
    setOnlyWishlist(false);
  };

  const pageTitle = onlyWishlist
    ? "YOUR WISHLIST"
    : selectedBrand !== "All"
    ? selectedBrand.toUpperCase()
    : preset.title || "ALL COLLECTIONS";

  const FilterPanelContent = () => (
    <div className="space-y-8">
      {/* Gender */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.22em] uppercase mb-3">GENDER</p>
        <div className="flex flex-wrap gap-2">
          {["All", "Men", "Women", "Unisex"].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setSelectedGender(g)}
              className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
                selectedGender === g
                  ? "bg-[#0D0D0D] text-[#F7F5F0] border-[#0D0D0D]"
                  : "border-[#0D0D0D]/20 hover:border-[#0D0D0D]"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.22em] uppercase mb-3">CATEGORY</p>
        <div className="flex flex-col gap-2">
          {["All", "Streetwear", "Sneakers", "Denim", "Essentials"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`text-left text-sm py-1 flex items-center justify-between ${
                selectedCategory === cat ? "font-bold text-[#0D0D0D]" : "text-[#63615C]"
              }`}
            >
              <span>{cat}</span>
              {selectedCategory === cat && <span className="w-1.5 h-1.5 rounded-full bg-[#0D0D0D]" />}
            </button>
          ))}
        </div>
      </div>

      {/* Brand */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.22em] uppercase mb-3">BRAND</p>
        <div className="flex flex-wrap gap-2">
          {["All", ...BRANDS_LIST.map((b) => b.name)].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setSelectedBrand(b)}
              className={`px-3 py-1.5 text-xs border transition-colors ${
                selectedBrand === b
                  ? "bg-[#0D0D0D] text-[#F7F5F0] border-[#0D0D0D]"
                  : "border-[#0D0D0D]/20 hover:border-[#0D0D0D]"
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      {/* Size */}
      <div>
        <p className="text-[11px] font-bold tracking-[0.22em] uppercase mb-3">SIZE</p>
        <div className="grid grid-cols-4 gap-2">
          {["All", "XS", "S", "M", "L", "XL", "XXL", "7", "8", "9", "10"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSelectedSize(s)}
              className={`py-2 text-xs font-medium border transition-colors ${
                selectedSize === s
                  ? "bg-[#0D0D0D] text-[#F7F5F0] border-[#0D0D0D]"
                  : "border-[#0D0D0D]/20 hover:border-[#0D0D0D]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Price */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[11px] font-bold tracking-[0.22em] uppercase">MAX PRICE</p>
          <span className="text-xs font-bold">{formatINR(maxPrice)}</span>
        </div>
        <input
          type="range"
          min={1000}
          max={15000}
          step={500}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#0D0D0D]"
        />
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full py-3 border border-[#0D0D0D] text-xs font-bold tracking-[0.2em] uppercase hover:bg-[#0D0D0D] hover:text-[#F7F5F0] transition-colors"
      >
        RESET ALL FILTERS
      </button>
    </div>
  );

  return (
    <main className="min-h-screen bg-white pt-28 pb-24">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-[11px] tracking-[0.2em] uppercase text-[#63615C] mb-4 flex items-center gap-2">
          <button type="button" onClick={() => navigate("/")} className="hover:text-[#0D0D0D]">
            HOME
          </button>
          <span>/</span>
          <span className="text-[#0D0D0D] font-semibold">{pageTitle}</span>
        </nav>

        {/* Header & Sort Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#0D0D0D]/15 mb-10">
          <div>
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl md:text-6xl uppercase tracking-tight">
              {pageTitle}
            </h1>
            <p className="text-xs tracking-[0.18em] uppercase text-[#63615C] mt-2">
              SHOWING {filteredProducts.length} CURATED{" "}
              {filteredProducts.length === 1 ? "PIECE" : "PIECES"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 border border-[#0D0D0D] text-xs font-bold tracking-[0.18em] uppercase"
            >
              <Icons.Filter className="w-4 h-4" />
              <span>FILTERS</span>
            </button>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent border border-[#0D0D0D]/25 px-4 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase focus:outline-none focus:border-[#0D0D0D]"
            >
              <option value="featured">SORT: FEATURED</option>
              <option value="price-asc">PRICE: LOW TO HIGH</option>
              <option value="price-desc">PRICE: HIGH TO LOW</option>
              <option value="discount">BIGGEST DISCOUNT</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-28 self-start pr-4">
            <FilterPanelContent />
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {filteredProducts.length === 0 ? (
              <div className="py-24 text-center border border-[#0D0D0D]/15 bg-[#EAE6DF]/40 px-6">
                <p className="font-display text-2xl font-bold uppercase">No Pieces Found</p>
                <p className="text-sm text-[#63615C] mt-2">
                  Try adjusting your filters to explore more of the Trendy Hubs archive.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-6 px-7 py-3 bg-[#0D0D0D] text-[#F7F5F0] text-xs font-bold tracking-[0.2em] uppercase"
                >
                  CLEAR FILTERS
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-12">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom-Up Animated Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-end lg:hidden">
          <div className="w-full max-h-[85vh] overflow-y-auto bg-[#F7F5F0] p-6 rounded-t-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#0D0D0D]/15">
              <span className="font-display font-bold text-lg tracking-[0.15em] uppercase">
                REFINE COLLECTION
              </span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Close filters"
                className="p-2"
              >
                <Icons.Close className="w-5 h-5" />
              </button>
            </div>
            <FilterPanelContent />
            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="mt-6 w-full py-4 bg-[#0D0D0D] text-[#F7F5F0] text-xs font-bold tracking-[0.2em] uppercase"
            >
              VIEW {filteredProducts.length} RESULTS
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

/* ============================================================================
   22. IMMERSIVE PRODUCT DETAILS PAGE (Gallery Zoom, Variants, WhatsApp)
   ============================================================================ */

function ProductDetailPage() {
  const {
    routeParams,
    navigate,
    addToCart,
    wishlist,
    toggleWishlist,
    setWhatsappModalProduct,
  } = useStore();

  const product = PRODUCTS.find((p) => p.id === Number(routeParams.id));

  const [activeImg, setActiveImg] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product?.sizes[0] || "M");
  const [selectedColor, setSelectedColor] = useState(product?.colors[0]?.name || "");
  const [quantity, setQuantity] = useState(1);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50, active: false });

  useEffect(() => {
    if (product) {
      setActiveImg(0);
      setSelectedSize(product.sizes[0]);
      setSelectedColor(product.colors[0]?.name || "");
      setQuantity(1);
    }
  }, [product]);

  if (!product) {
    return (
      <main className="min-h-[75vh] pt-36 pb-20 flex flex-col items-center justify-center text-center px-6 bg-white">
        <h1 className="font-display text-4xl font-extrabold uppercase">Product Not Found</h1>
        <p className="text-sm text-[#63615C] mt-3">
          This piece may have sold out or moved from the archive.
        </p>
        <button
          type="button"
          onClick={() => navigate("/products")}
          className="mt-6 px-8 py-4 bg-[#0D0D0D] text-[#F7F5F0] text-xs font-bold tracking-[0.2em] uppercase"
        >
          RETURN TO COLLECTION
        </button>
      </main>
    );
  }

  const isWishlisted = wishlist.includes(product.id);
  const related = PRODUCTS.filter((p) => p.id !== product.id && p.category === product.category).slice(
    0,
    3
  );

  return (
    <main className="min-h-screen bg-white pt-28 pb-24">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="text-[11px] tracking-[0.2em] uppercase text-[#63615C] mb-8 flex items-center gap-2"
        >
          <button type="button" onClick={() => navigate("/")} className="hover:text-[#0D0D0D]">
            HOME
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => navigate("/products", { category: product.category })}
            className="hover:text-[#0D0D0D]"
          >
            {product.category}
          </button>
          <span>/</span>
          <span className="text-[#0D0D0D] font-semibold truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Interactive Image Gallery with Hover Zoom */}
          <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
            {/* Thumbnails */}
            <div className="flex sm:flex-col gap-3 overflow-x-auto sm:overflow-visible shrink-0">
              {product.images.map((img, idx) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setActiveImg(idx)}
                  className={`w-20 h-24 sm:w-24 sm:h-28 overflow-hidden bg-neutral-100 border-2 transition-all shrink-0 ${
                    activeImg === idx
                      ? "border-[#0D0D0D] opacity-100"
                      : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                >
                  <img
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            {/* Main Zoomable Image */}
            <div
              onMouseEnter={() => setZoomOrigin((z) => ({ ...z, active: true }))}
              onMouseLeave={() => setZoomOrigin({ x: 50, y: 50, active: false })}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                setZoomOrigin({ x, y, active: true });
              }}
              className="relative flex-1 aspect-[3/4] overflow-hidden bg-neutral-100 cursor-zoom-in"
            >
              <img
                key={activeImg}
                src={product.images[activeImg] || product.images[0]}
                alt={product.name}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_IMAGE;
                }}
                style={
                  zoomOrigin.active
                    ? {
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        transform: "scale(1.65)",
                      }
                    : undefined
                }
                className="w-full h-full object-cover transition-transform duration-300 ease-out animate-fadeIn"
              />
              {product.badge && (
                <span className="absolute top-4 left-4 bg-[#0D0D0D] text-white text-[10px] font-bold tracking-[0.2em] uppercase px-3 py-1">
                  {product.badge}
                </span>
              )}
            </div>
          </div>

          {/* Right: Product Info & Actions */}
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => navigate("/brand", { brandName: product.brand })}
                className="text-xs font-bold tracking-[0.24em] uppercase text-[#63615C] hover:text-[#0D0D0D]"
              >
                {product.brand}
              </button>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Icons.Star className="w-3.5 h-3.5 text-[#0D0D0D]" />
                <span>{product.rating}</span>
                <span className="text-[#63615C]">({product.reviews})</span>
              </div>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0D0D0D] mt-2">
              {product.name}
            </h1>
            <p className="mt-3 text-sm text-[#63615C] leading-relaxed">{product.description}</p>

            {/* Pricing */}
            <div className="mt-6 pb-6 border-b border-[#0D0D0D]/15 flex items-baseline gap-3">
              <span className="font-display font-extrabold text-3xl text-[#0D0D0D]">
                {formatINR(product.salePrice)}
              </span>
              {product.price > product.salePrice && (
                <>
                  <span className="text-base text-[#63615C] line-through">
                    {formatINR(product.price)}
                  </span>
                  <span className="text-xs font-bold tracking-[0.16em] uppercase text-[#D9381E]">
                    {product.discount}% OFF
                  </span>
                </>
              )}
            </div>

            {/* Color Selector */}
            <div className="mt-6">
              <p className="text-[11px] font-bold tracking-[0.2em] uppercase mb-3">
                COLOR: <span className="text-[#63615C] font-medium">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {product.colors.map((c) => {
                  const active = selectedColor === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c.name)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 border text-xs font-medium transition-all ${
                        active
                          ? "border-[#0D0D0D] bg-[#0D0D0D] text-white"
                          : "border-[#0D0D0D]/20 hover:border-[#0D0D0D]"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: c.hex }}
                        className="w-3 h-3 rounded-full border border-white/40"
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector */}
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] font-bold tracking-[0.2em] uppercase">
                  SIZE: <span className="text-[#63615C] font-medium">{selectedSize}</span>
                </p>
                <span className="text-[11px] tracking-[0.14em] uppercase text-[#128C7E] font-semibold">
                  {product.inStock ? "IN STOCK" : "OUT OF STOCK"}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSize(s)}
                    className={`py-3 text-xs font-bold border transition-all ${
                      selectedSize === s
                        ? "bg-[#0D0D0D] text-white border-[#0D0D0D]"
                        : "border-[#0D0D0D]/20 hover:border-[#0D0D0D]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Primary CTAs */}
            <div className="mt-8 space-y-3">
              <div className="flex gap-3">
                <div className="flex items-center border border-[#0D0D0D]/25 shrink-0">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-3.5 hover:bg-neutral-100"
                  >
                    <Icons.Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-bold">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="px-3.5 py-3.5 hover:bg-neutral-100"
                  >
                    <Icons.Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={(e) =>
                    addToCart(
                      product,
                      { size: selectedSize, color: selectedColor, quantity },
                      e
                    )
                  }
                  className="flex-1 py-4 px-6 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.22em] uppercase hover:opacity-90 transition-opacity"
                >
                  ADD TO BAG — {formatINR(product.salePrice * quantity)}
                </button>

                <button
                  type="button"
                  aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                  onClick={() => toggleWishlist(product.id, product.name)}
                  className={`px-4 border transition-colors ${
                    isWishlisted
                      ? "bg-[#0D0D0D] text-white border-[#0D0D0D]"
                      : "border-[#0D0D0D]/25 hover:border-[#0D0D0D]"
                  }`}
                >
                  <Icons.Heart className="w-5 h-5" filled={isWishlisted} />
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setWhatsappModalProduct({
                    ...product,
                    presetSize: selectedSize,
                    presetColor: selectedColor,
                    presetQuantity: quantity,
                  })
                }
                className="w-full py-4 bg-[#128C7E] text-white text-xs font-bold tracking-[0.22em] uppercase hover:bg-[#0e7266] transition-colors flex items-center justify-center gap-2.5"
              >
                <Icons.WhatsApp className="w-4 h-4" />
                <span>BUY ON WHATSAPP</span>
              </button>
            </div>

            {/* Trust Highlights */}
            <div className="mt-8 pt-6 border-t border-[#0D0D0D]/10 grid grid-cols-3 gap-4 text-[11px] text-[#63615C]">
              <div>
                <p className="font-bold text-[#0D0D0D] uppercase tracking-wider">Authentic</p>
                <p className="mt-0.5">Verified brand source</p>
              </div>
              <div>
                <p className="font-bold text-[#0D0D0D] uppercase tracking-wider">Easy Returns</p>
                <p className="mt-0.5">7-day exchange window</p>
              </div>
              <div>
                <p className="font-bold text-[#0D0D0D] uppercase tracking-wider">COD Available</p>
                <p className="mt-0.5">Pan-India delivery</p>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-24 pt-16 border-t border-[#0D0D0D]/10">
            <h2 className="font-display font-extrabold text-3xl uppercase tracking-tight mb-10">
              YOU MAY ALSO LIKE
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

/* ============================================================================
   23. SLIDE-OVER CART DRAWER & FULL CART PAGE (Multi-Product WhatsApp Checkout)
   ============================================================================ */

function CartDrawer() {
  const {
    isCartOpen,
    setIsCartOpen,
    cart,
    cartCount,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useStore();

  if (!isCartOpen) return null;

  const remainingForFreeShipping = Math.max(0, SITE_CONFIG.freeShippingThreshold - cartSubtotal);

  return (
    <div className="fixed inset-0 z-[115] bg-black/50 backdrop-blur-sm flex justify-end">
      <div
        className="absolute inset-0"
        aria-hidden="true"
        onClick={() => setIsCartOpen(false)}
      />
      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl animate-slideLeft">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#0D0D0D]/15 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Icons.Bag className="w-5 h-5" />
            <span className="font-display font-extrabold text-base tracking-[0.18em] uppercase">
              YOUR BAG ({cartCount})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close bag"
            className="p-2 hover:opacity-70"
          >
            <Icons.Close className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Indicator */}
        {cart.length > 0 && (
          <div className="px-6 py-3 bg-neutral-50 border-b border-[#0D0D0D]/10 text-[11px] tracking-[0.12em] uppercase">
            {remainingForFreeShipping === 0 ? (
              <span className="text-[#128C7E] font-bold">
                YOU’VE UNLOCKED COMPLIMENTARY EXPRESS SHIPPING
              </span>
            ) : (
              <span className="text-[#63615C]">
                ADD{" "}
                <strong className="text-[#0D0D0D]">{formatINR(remainingForFreeShipping)}</strong>{" "}
                MORE FOR FREE SHIPPING
              </span>
            )}
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <Icons.Bag className="w-10 h-10 text-[#0D0D0D]/30 mb-4" />
              <p className="font-display font-bold text-lg uppercase">Your bag is empty</p>
              <p className="text-xs text-[#63615C] mt-1 max-w-xs">
                Explore our latest streetwear, sneakers, and tailored essentials.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate("/products");
                }}
                className="mt-6 px-7 py-3.5 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.2em] uppercase"
              >
                SHOP NOW
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.cartKey}
                className="flex gap-4 pb-5 border-b border-[#0D0D0D]/10"
              >
                <img
                  src={item.images[0]}
                  alt={item.name}
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate("/product", { id: item.id });
                  }}
                  className="w-20 h-26 object-cover bg-neutral-100 cursor-pointer shrink-0"
                />
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C]">
                        {item.brand}
                      </p>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeFromCart(item.cartKey)}
                        className="text-[#63615C] hover:text-[#D9381E]"
                      >
                        <Icons.Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="font-display font-bold text-sm truncate mt-0.5">{item.name}</p>
                    <p className="text-[11px] text-[#63615C] mt-1">
                      Size: {item.selectedSize} · {item.selectedColor}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center border border-[#0D0D0D]/20">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateCartQuantity(item.cartKey, -1)}
                        className="px-2.5 py-1"
                      >
                        <Icons.Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateCartQuantity(item.cartKey, 1)}
                        className="px-2.5 py-1"
                      >
                        <Icons.Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-display font-bold text-sm">
                      {formatINR(item.salePrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Actions */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-[#0D0D0D]/15 bg-neutral-50 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold tracking-[0.2em] uppercase text-[#63615C]">
                SUBTOTAL
              </span>
              <span className="font-display font-extrabold text-xl">
                {formatINR(cartSubtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                navigate("/cart");
              }}
              className="w-full py-4 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.22em] uppercase hover:opacity-90 transition-opacity"
            >
              PROCEED TO WHATSAPP CHECKOUT
            </button>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              className="w-full py-2.5 text-xs font-semibold tracking-[0.18em] uppercase text-[#63615C] hover:text-[#0D0D0D]"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

function CartPage() {
  const {
    cart,
    cartSubtotal,
    updateCartQuantity,
    updateCartVariant,
    removeFromCart,
    navigate,
    showToast,
  } = useStore();

  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [errors, setErrors] = useState({});
  const [previewMessage, setPreviewMessage] = useState("");

  const validateCustomer = () => {
    const nextErrors = {};
    if (!customer.name.trim()) nextErrors.name = "Full name is required.";
    if (!/^\d{10}$/.test(customer.phone.replace(/\D/g, ""))) {
      nextErrors.phone = "Enter a valid 10-digit phone number.";
    }
    if (customer.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!customer.address.trim()) nextErrors.address = "Delivery address is required.";
    if (!customer.city.trim()) nextErrors.city = "City is required.";
    if (!customer.state.trim()) nextErrors.state = "State is required.";
    if (!/^\d{6}$/.test(customer.pincode.trim())) nextErrors.pincode = "Enter a valid 6-digit pincode.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleWhatsAppCheckout = (e) => {
    e.preventDefault();
    if (!validateCustomer()) {
      showToast("Please complete all required delivery details.");
      return;
    }
    const shipping = cartSubtotal >= SITE_CONFIG.freeShippingThreshold ? 0 : 149;
    const msg = buildCartWhatsAppMessage(cart, cartSubtotal + shipping, customer);
    setPreviewMessage(msg);
    openWhatsAppWithMessage(msg);
    showToast("Opening WhatsApp with your complete Trendy Hubs order!");
  };

  return (
    <main className="min-h-screen bg-white pt-28 pb-24">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <div className="pb-8 border-b border-[#0D0D0D]/15 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#63615C] mb-2">
              CONCIERGE CHECKOUT
            </p>
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl uppercase tracking-tight">
              SHOPPING BAG
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate("/products")}
            className="text-xs font-semibold tracking-[0.2em] uppercase border-b border-[#0D0D0D] pb-1 self-start sm:self-auto"
          >
            CONTINUE SHOPPING
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="py-24 text-center border border-[#0D0D0D]/15 bg-neutral-50 px-6">
            <h2 className="font-display text-3xl font-bold uppercase">Your Bag is Empty</h2>
            <p className="text-sm text-[#63615C] mt-2">
              Discover our curated drops and start building your look.
            </p>
            <button
              type="button"
              onClick={() => navigate("/products")}
              className="mt-6 px-8 py-4 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.2em] uppercase"
            >
              EXPLORE COLLECTION
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Cart Items List */}
            <div className="lg:col-span-7 space-y-6">
              {cart.map((item) => (
                <div
                  key={item.cartKey}
                  className="flex flex-col sm:flex-row gap-5 pb-6 border-b border-[#0D0D0D]/15"
                >
                  <img
                    src={item.images[0]}
                    alt={item.name}
                    onClick={() => navigate("/product", { id: item.id })}
                    className="w-full sm:w-32 h-44 object-cover bg-neutral-100 cursor-pointer shrink-0"
                  />
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#63615C]">
                            {item.brand}
                          </p>
                          <h3 className="font-display font-bold text-lg mt-0.5">{item.name}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.cartKey)}
                          className="text-[#63615C] hover:text-[#D9381E] p-1"
                        >
                          <Icons.Trash className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-3">
                        <select
                          aria-label="Select size"
                          value={item.selectedSize}
                          onChange={(e) =>
                            updateCartVariant(item.cartKey, "selectedSize", e.target.value)
                          }
                          className="bg-white border border-[#0D0D0D]/20 px-3 py-1.5 text-xs font-semibold"
                        >
                          {item.sizes.map((s) => (
                            <option key={s} value={s}>
                              Size: {s}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Select color"
                          value={item.selectedColor}
                          onChange={(e) =>
                            updateCartVariant(item.cartKey, "selectedColor", e.target.value)
                          }
                          className="bg-white border border-[#0D0D0D]/20 px-3 py-1.5 text-xs font-semibold"
                        >
                          {item.colors.map((c) => (
                            <option key={c.name} value={c.name}>
                              Color: {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between">
                      <div className="flex items-center border border-[#0D0D0D]/25">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.cartKey, -1)}
                          className="px-3 py-1.5"
                        >
                          <Icons.Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.cartKey, 1)}
                          className="px-3 py-1.5"
                        >
                          <Icons.Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-display font-extrabold text-lg">
                        {formatINR(item.salePrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Customer Details & WhatsApp Multi-Product Order Form */}
            <div className="lg:col-span-5 bg-neutral-50 border border-[#0D0D0D]/15 p-6 sm:p-8">
              <h2 className="font-display font-extrabold text-2xl uppercase tracking-tight mb-6">
                DELIVERY DETAILS
              </h2>

              <form onSubmit={handleWhatsAppCheckout} className="space-y-4">
                {[
                  { key: "name", label: "Full Name *", placeholder: "Aarav Mehta" },
                  { key: "phone", label: "Phone Number *", placeholder: "9876543210" },
                  { key: "email", label: "Email (Optional)", placeholder: "aarav@example.com" },
                  { key: "address", label: "Street Address *", placeholder: "Flat / House No, Street" },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] font-bold tracking-[0.2em] uppercase mb-1.5">
                      {f.label}
                    </label>
                    <input
                      type="text"
                      value={customer[f.key]}
                      onChange={(e) => setCustomer({ ...customer, [f.key]: e.target.value })}
                      placeholder={f.placeholder}
                      className="w-full bg-white border border-[#0D0D0D]/20 px-3.5 py-3 text-sm focus:outline-none focus:border-[#0D0D0D]"
                    />
                    {errors[f.key] && (
                      <p className="text-[11px] text-[#D9381E] mt-1">{errors[f.key]}</p>
                    )}
                  </div>
                ))}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: "city", label: "City *", placeholder: "Mumbai" },
                    { key: "state", label: "State *", placeholder: "Maharashtra" },
                    { key: "pincode", label: "Pincode *", placeholder: "400001" },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="block text-[10px] font-bold tracking-[0.2em] uppercase mb-1.5">
                        {f.label}
                      </label>
                      <input
                        type="text"
                        value={customer[f.key]}
                        onChange={(e) => setCustomer({ ...customer, [f.key]: e.target.value })}
                        placeholder={f.placeholder}
                        className="w-full bg-white border border-[#0D0D0D]/20 px-3.5 py-3 text-sm focus:outline-none focus:border-[#0D0D0D]"
                      />
                      {errors[f.key] && (
                        <p className="text-[11px] text-[#D9381E] mt-1">{errors[f.key]}</p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-5 mt-5 border-t border-[#0D0D0D]/15 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#63615C]">Shipping</span>
                    <span className="font-semibold text-[#128C7E]">
                      {cartSubtotal >= SITE_CONFIG.freeShippingThreshold ? "FREE" : formatINR(149)}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline pt-2">
                    <span className="font-display font-bold uppercase tracking-wider">TOTAL</span>
                    <span className="font-display font-extrabold text-2xl">
                      {formatINR(
                        cartSubtotal +
                          (cartSubtotal >= SITE_CONFIG.freeShippingThreshold ? 0 : 149)
                      )}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-4 bg-[#128C7E] text-white text-xs font-bold tracking-[0.22em] uppercase hover:bg-[#0e7266] transition-colors flex items-center justify-center gap-2.5"
                >
                  <Icons.WhatsApp className="w-4 h-4" />
                  <span>CONFIRM ORDER ON WHATSAPP</span>
                </button>
              </form>

              {previewMessage && (
                <div className="mt-5 p-4 bg-white border border-[#0D0D0D]/15 text-xs">
                  <p className="font-bold uppercase tracking-wider mb-2">Generated WhatsApp Order:</p>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] text-[#63615C]">
                    {previewMessage}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/* ============================================================================
   24. SINGLE-PRODUCT QUICK WHATSAPP ORDER MODAL & SEARCH OVERLAY
   ============================================================================ */

function WhatsAppOrderModal() {
  const { whatsappModalProduct, setWhatsappModalProduct, showToast } = useStore();
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [qty, setQty] = useState(1);
  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
  });

  useEffect(() => {
    if (whatsappModalProduct) {
      setSize(whatsappModalProduct.presetSize || whatsappModalProduct.sizes[0]);
      setColor(
        whatsappModalProduct.presetColor || whatsappModalProduct.colors[0]?.name || "Standard"
      );
      setQty(whatsappModalProduct.presetQuantity || 1);
    }
  }, [whatsappModalProduct]);

  if (!whatsappModalProduct) return null;

  const handleSend = (e) => {
    e.preventDefault();
    const msg = buildSingleProductWhatsAppMessage(
      whatsappModalProduct,
      { size, color, quantity: qty },
      customer
    );
    openWhatsAppWithMessage(msg);
    showToast("Launching WhatsApp order concierge...");
    setWhatsappModalProduct(null);
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white p-6 sm:p-8 max-h-[90vh] overflow-y-auto shadow-2xl animate-fadeIn">
        <div className="flex items-center justify-between pb-4 border-b border-[#0D0D0D]/15 mb-5">
          <div className="flex items-center gap-2 text-[#128C7E]">
            <Icons.WhatsApp className="w-5 h-5" />
            <span className="font-display font-bold text-sm tracking-[0.2em] uppercase">
              BUY ON WHATSAPP
            </span>
          </div>
          <button
            type="button"
            onClick={() => setWhatsappModalProduct(null)}
            aria-label="Close modal"
            className="p-1.5"
          >
            <Icons.Close className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-4 mb-6">
          <img
            src={whatsappModalProduct.images[0]}
            alt={whatsappModalProduct.name}
            className="w-16 h-22 object-cover bg-[#EAE6DF]"
          />
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#63615C]">
              {whatsappModalProduct.brand}
            </p>
            <p className="font-display font-bold text-base">{whatsappModalProduct.name}</p>
            <p className="font-display font-bold text-sm text-[#D9381E] mt-1">
              {formatINR(whatsappModalProduct.salePrice * qty)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSend} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Size
              </label>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full bg-white border border-[#0D0D0D]/20 px-2.5 py-2 text-xs"
              >
                {whatsappModalProduct.sizes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Color
              </label>
              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full bg-white border border-[#0D0D0D]/20 px-2.5 py-2 text-xs"
              >
                {whatsappModalProduct.colors.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.18em] uppercase mb-1">
                Qty
              </label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                className="w-full bg-white border border-[#0D0D0D]/20 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Your Name"
              value={customer.name}
              onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
              className="bg-white border border-[#0D0D0D]/20 px-3 py-2.5 text-xs"
            />
            <input
              type="text"
              placeholder="Phone Number"
              value={customer.phone}
              onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
              className="bg-white border border-[#0D0D0D]/20 px-3 py-2.5 text-xs"
            />
          </div>
          <input
            type="text"
            placeholder="Delivery Address"
            value={customer.address}
            onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
            className="w-full bg-white border border-[#0D0D0D]/20 px-3 py-2.5 text-xs"
          />
          <div className="grid grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="City"
              value={customer.city}
              onChange={(e) => setCustomer({ ...customer, city: e.target.value })}
              className="bg-white border border-[#0D0D0D]/20 px-3 py-2.5 text-xs"
            />
            <input
              type="text"
              placeholder="State"
              value={customer.state}
              onChange={(e) => setCustomer({ ...customer, state: e.target.value })}
              className="bg-white border border-[#0D0D0D]/20 px-3 py-2.5 text-xs"
            />
            <input
              type="text"
              placeholder="Pincode"
              value={customer.pincode}
              onChange={(e) => setCustomer({ ...customer, pincode: e.target.value })}
              className="bg-white border border-[#0D0D0D]/20 px-3 py-2.5 text-xs"
            />
          </div>

          <button
            type="submit"
            className="w-full py-4 bg-[#128C7E] text-white text-xs font-bold tracking-[0.2em] uppercase hover:bg-[#0e7266] transition-colors flex items-center justify-center gap-2"
          >
            <Icons.WhatsApp className="w-4 h-4" />
            <span>SEND ORDER TO WHATSAPP</span>
          </button>
        </form>
      </div>
    </div>
  );
}

function SearchOverlay() {
  const { isSearchOpen, setIsSearchOpen, navigate } = useStore();
  const [query, setQuery] = useState("");

  if (!isSearchOpen) return null;

  const results = query.trim()
    ? PRODUCTS.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.brand.toLowerCase().includes(query.toLowerCase()) ||
          p.category.toLowerCase().includes(query.toLowerCase())
      )
    : PRODUCTS.slice(0, 4);

  return (
    <div className="fixed inset-0 z-[110] bg-[#0D0D0D]/95 backdrop-blur-md text-[#F7F5F0] p-6 md:p-12 overflow-y-auto animate-fadeIn">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-10">
          <span className="text-xs tracking-[0.26em] uppercase text-white/50">SEARCH ARCHIVE</span>
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            aria-label="Close search"
            className="p-2 border border-white/20 rounded-full"
          >
            <Icons.Close className="w-5 h-5" />
          </button>
        </div>

        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Nike, Sneakers, Denim, Oversized..."
          className="w-full bg-transparent border-b border-white/30 pb-4 font-display text-2xl sm:text-4xl md:text-5xl font-bold focus:outline-none focus:border-white placeholder:text-white/25"
        />

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {results.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setIsSearchOpen(false);
                navigate("/product", { id: p.id });
              }}
              className="text-left group"
            >
              <div className="aspect-[3/4] overflow-hidden bg-white/5 mb-3">
                <img
                  src={p.images[0]}
                  alt={p.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <p className="text-[10px] tracking-[0.2em] uppercase text-white/50">{p.brand}</p>
              <p className="font-display font-bold text-sm mt-0.5">{p.name}</p>
              <p className="text-xs text-[#E8C5B0] mt-1">{formatINR(p.salePrice)}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   25. SECONDARY PAGES (Brands Directory, About, Contact, FAQ)
   ============================================================================ */

function BrandsPage() {
  const { navigate } = useStore();
  return (
    <main className="min-h-screen bg-white pt-28 pb-24">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#63615C] mb-3">
          GLOBAL DIRECTORY
        </p>
        <h1 className="font-display font-extrabold text-5xl md:text-7xl uppercase tracking-tight mb-14">
          PARTNER BRANDS
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {BRANDS_LIST.map((b) => (
            <button
              key={b.name}
              type="button"
              onClick={() => navigate("/brand", { brandName: b.name })}
              className="group text-left border border-[#0D0D0D]/15 bg-[#F7F5F0] overflow-hidden"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#EAE6DF]">
                <img
                  src={b.image}
                  alt={b.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <div className="p-6">
                <p className="text-[10px] tracking-[0.22em] uppercase text-[#63615C]">{b.origin}</p>
                <h2 className="font-display font-extrabold text-2xl uppercase mt-1">{b.name}</h2>
                <p className="text-xs text-[#63615C] mt-2">{b.tagline}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

function AboutPage() {
  return (
    <main className="min-h-screen bg-white pt-28 pb-24">
      <div className="max-w-5xl mx-auto px-5 md:px-10">
        <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#63615C] mb-4">
          THE MANIFESTO
        </p>
        <h1 className="font-display font-extrabold text-5xl sm:text-6xl md:text-7xl uppercase leading-[0.95] tracking-tight">
          FASHION AS AN EXPERIENCE, NOT A CATALOG.
        </h1>
        <p className="mt-8 text-base md:text-lg text-[#63615C] leading-relaxed max-w-3xl">
          Born in 2026, Trendy Hubs bridges the gap between high-fashion digital storytelling and
          effortless modern commerce. We curate global streetwear, timeless denim, and coveted
          sneakers—paired with instant WhatsApp concierge service so every order feels personal.
        </p>
        <div className="mt-14 aspect-[16/9] overflow-hidden bg-[#EAE6DF]">
          <img
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1400&q=85"
            alt="Trendy Hubs Studio"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </main>
  );
}

function ContactPage() {
  const { showToast } = useStore();
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  return (
    <main className="min-h-screen bg-white pt-28 pb-24">
      <div className="max-w-4xl mx-auto px-5 md:px-10">
        <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#63615C] mb-3">
          24/7 CONCIERGE
        </p>
        <h1 className="font-display font-extrabold text-5xl md:text-6xl uppercase tracking-tight mb-10">
          GET IN TOUCH
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="space-y-6">
            <p className="text-sm text-[#63615C] leading-relaxed">
              Need sizing guidance, bulk drop inquiries, or instant order support? Chat directly
              with our stylists on WhatsApp or drop us a message.
            </p>
            <button
              type="button"
              onClick={() =>
                openWhatsAppWithMessage("Hello Trendy Hubs Concierge, I have a question.")
              }
              className="inline-flex items-center gap-3 px-7 py-4 bg-[#128C7E] text-white text-xs font-bold tracking-[0.2em] uppercase"
            >
              <Icons.WhatsApp className="w-4 h-4" />
              <span>CHAT ON WHATSAPP</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.name || !form.message) {
                showToast("Please fill in your name and message.");
                return;
              }
              showToast("Message received. Our concierge will respond shortly.");
              setForm({ name: "", email: "", message: "" });
            }}
            className="space-y-4"
          >
            <input
              type="text"
              placeholder="Your Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-transparent border-b border-[#0D0D0D]/30 py-3 text-sm focus:outline-none focus:border-[#0D0D0D]"
            />
            <input
              type="email"
              placeholder="Email Address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-transparent border-b border-[#0D0D0D]/30 py-3 text-sm focus:outline-none focus:border-[#0D0D0D]"
            />
            <textarea
              rows={4}
              placeholder="How can we help?"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full bg-transparent border-b border-[#0D0D0D]/30 py-3 text-sm focus:outline-none focus:border-[#0D0D0D]"
            />
            <button
              type="submit"
              className="px-8 py-4 bg-[#0D0D0D] text-[#F7F5F0] text-xs font-bold tracking-[0.2em] uppercase"
            >
              SEND MESSAGE
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

/* ============================================================================
   26. HOME PAGE COMPOSITION & MAIN ROUTER SHELL
   ============================================================================ */

function HomePage() {
  return (
    <main>
      <Hero />
      <FashionMarquee />
      <BrandMarquee />
      <AdScroller />
      <CategoryShowcase />
      <FeaturedDrop />
      <HorizontalProductScroll />
      <TrendingNow />
      <WhyTrendyHubs />
      <HowItWorks />
      <BrandShowcase />
      <EditorialBanner />
      <TestimonialsSection />
      <FAQSection />
      <NewsletterSection />
    </main>
  );
}

function ToastNotification() {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div
      role="status"
      className="fixed bottom-6 right-6 z-[9999] bg-[#0D0D0D] text-[#F7F5F0] px-5 py-3.5 shadow-2xl border border-white/15 flex items-center gap-3 max-w-sm animate-slideUp"
    >
      <span className="w-2 h-2 rounded-full bg-[#D9381E] shrink-0" />
      <span className="text-xs font-medium tracking-wide">{toast.message}</span>
    </div>
  );
}

function PageTransitionOverlay() {
  const { transitionPhase } = useStore();
  if (transitionPhase === "idle") return null;

  const isEntering = transitionPhase === "entering";
  const isInitial = transitionPhase === "initial";
  const isLeaving = transitionPhase === "leaving";

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[9990] bg-[#0D0D0D] text-[#F7F5F0] flex flex-col items-center justify-center pointer-events-auto ${
        isEntering
          ? "animate-curtainIn"
          : isLeaving
          ? "animate-curtainOut pointer-events-none"
          : ""
      }`}
    >
      <div className="flex flex-col items-center gap-4 px-6">
        <span className="text-[10px] font-semibold tracking-[0.34em] uppercase text-[#E8C5B0]">
          EST. 2026 — FASHION ARCHIVE
        </span>
        <span
          className={`font-display font-extrabold text-3xl sm:text-5xl md:text-6xl tracking-[0.26em] uppercase text-white ${
            isInitial || isEntering ? "animate-fadeIn" : ""
          }`}
        >
          {SITE_CONFIG.brandName}
        </span>
        <div className="w-40 h-[2px] bg-white/15 overflow-hidden mt-1">
          <div className="h-full w-full bg-[#F7F5F0] origin-left animate-curtainBar" />
        </div>
      </div>
    </div>
  );
}

function AppShell() {
  const { route } = useStore();

  const renderPage = () => {
    switch (route) {
      case "/":
        return <HomePage />;
      case "/men":
        return <ProductListingPage preset={{ gender: "Men", title: "MEN'S COLLECTION" }} />;
      case "/women":
        return <ProductListingPage preset={{ gender: "Women", title: "WOMEN'S COLLECTION" }} />;
      case "/sneakers":
        return <ProductListingPage preset={{ category: "Sneakers", title: "SNEAKER CULTURE" }} />;
      case "/new":
        return <ProductListingPage preset={{ newOnly: true, title: "NEW ARRIVALS" }} />;
      case "/sale":
        return <ProductListingPage preset={{ saleOnly: true, title: "ARCHIVE SALE" }} />;
      case "/products":
        return <ProductListingPage preset={{ title: "ALL COLLECTIONS" }} />;
      case "/brand":
        return <ProductListingPage />;
      case "/brands":
        return <BrandsPage />;
      case "/product":
        return <ProductDetailPage />;
      case "/cart":
        return <CartPage />;
      case "/about":
        return <AboutPage />;
      case "/contact":
        return <ContactPage />;
      case "/faq":
        return (
          <main className="pt-20 bg-white">
            <FAQSection />
          </main>
        );
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#0D0D0D] font-sans antialiased selection:bg-[#0D0D0D] selection:text-white overflow-x-clip">
      <style>{`
        .font-display { font-family: 'Syne', sans-serif; }
        .font-serif { font-family: 'Cormorant Garamond', Georgia, serif; }
        .font-sans { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
        .text-outline-dark {
          -webkit-text-stroke: 1.5px #0D0D0D;
          color: transparent;
        }
        @keyframes marquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        @keyframes marqueeReverse {
          0% { transform: translateX(-50%); }
          100% { transform: translateX(0%); }
        }
        .marquee-track {
          animation: marquee 28s linear infinite;
        }
        .marquee-track-reverse {
          animation: marqueeReverse 34s linear infinite;
        }
        .marquee-track:hover, .marquee-track-reverse:hover {
          animation-play-state: paused;
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideLeft {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        @keyframes tabProgress {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        @keyframes curtainIn {
          from { transform: translateY(100%); }
          to { transform: translateY(0%); }
        }
        @keyframes curtainOut {
          from { transform: translateY(0%); }
          to { transform: translateY(-100%); }
        }
        @keyframes curtainBar {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        .animate-fadeIn { animation: fadeIn 0.35s ease-out both; }
        .animate-slideUp { animation: slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-slideLeft { animation: slideLeft 0.35s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .animate-tabProgress { animation: tabProgress 5.2s linear forwards; }
        .animate-curtainIn { animation: curtainIn 0.34s cubic-bezier(0.76, 0, 0.24, 1) both; }
        .animate-curtainOut { animation: curtainOut 0.44s cubic-bezier(0.76, 0, 0.24, 1) both; }
        .animate-curtainBar { animation: curtainBar 0.48s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @media (prefers-reduced-motion: reduce) {
          .marquee-track, .marquee-track-reverse { animation: none; }
        }
      `}</style>

      <PageTransitionOverlay />
      <CustomCursor />
      <Navbar />
      {renderPage()}
      <Footer />
      <CartDrawer />
      <SearchOverlay />
      <WhatsAppOrderModal />
      <ToastNotification />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}