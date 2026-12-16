import "dotenv/config";
import mongoose from "mongoose";
import Brand from "../models/Brand.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import { slugify } from "../utils/slugify.js";

const image = (photoId, alt) => ({
  url: `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1200&q=85`,
  alt,
});

const categories = [
  { name: "Streetwear", description: "Relaxed everyday essentials.", subcategories: ["T-Shirts", "Overshirts"] },
  { name: "Sneakers", description: "Everyday sneakers and statement pairs.", subcategories: ["Low Tops", "Running"] },
  { name: "Denim", description: "Modern denim staples.", subcategories: ["Jeans", "Jackets"] },
  { name: "Essentials", description: "Versatile wardrobe foundations.", subcategories: ["Outerwear", "Basics"] },
];

const brands = [
  { name: "Nike", description: "Sport and streetwear.", origin: "United States" },
  { name: "Adidas", description: "Sportswear and classic sneakers.", origin: "Germany" },
  { name: "Levi's", description: "Denim and casualwear.", origin: "United States" },
  { name: "Puma", description: "Sportswear and street style.", origin: "Germany" },
  { name: "Zara", description: "Contemporary fashion.", origin: "Spain" },
];

const productSpecs = [
  {
    name: "Heavyweight Essential Tee", brand: "Nike", category: "Streetwear", price: 1099, compareAtPrice: 1499,
    description: "A relaxed cotton tee with a clean, everyday silhouette.", image: image("photo-1583743814966-8936f5b7be1a", "Black heavyweight cotton t-shirt"),
    sizes: ["S", "M", "L", "XL"], color: "Black", stock: [8, 14, 11, 5], tags: ["trending", "basics"], featured: true,
  },
  {
    name: "Campus Suede Low Sneakers", brand: "Adidas", category: "Sneakers", price: 7499, compareAtPrice: 9999,
    description: "Low profile suede sneakers with a cushioned everyday fit.", image: image("photo-1552346154-21d32810aba3", "Suede low top sneakers"),
    sizes: ["7", "8", "9", "10"], color: "Sand", stock: [3, 8, 12, 6], tags: ["trending", "sneakers"], featured: true,
  },
  {
    name: "Relaxed Straight Denim", brand: "Levi's", category: "Denim", price: 3199, compareAtPrice: 4599,
    description: "Easy straight-leg denim in a versatile vintage indigo wash.", image: image("photo-1542272604-787c3835535d", "Indigo denim jeans"),
    sizes: ["30", "32", "34", "36"], color: "Indigo", stock: [4, 9, 7, 3], tags: ["denim", "trending"], featured: true,
  },
  {
    name: "Sculpted Runner Sneakers", brand: "Puma", category: "Sneakers", price: 5999, compareAtPrice: 8999,
    description: "A lightweight mesh runner with a bold sculpted sole.", image: image("photo-1542291026-7eec264c27ff", "Red running sneaker"),
    sizes: ["7", "8", "9", "10"], color: "Red", stock: [6, 10, 9, 4], tags: ["running", "sale"], featured: false,
  },
  {
    name: "Tailored Trench Coat", brand: "Zara", category: "Essentials", price: 6499, compareAtPrice: 8999,
    description: "A fluid, double-breasted layer for cool-weather dressing.", image: image("photo-1539109136881-3be0616acf4b", "Neutral tailored outerwear"),
    sizes: ["XS", "S", "M", "L"], color: "Camel", stock: [2, 5, 6, 3], tags: ["outerwear", "new"], featured: true,
  },
  {
    name: "Boxy Cotton Overshirt", brand: "Zara", category: "Streetwear", price: 2799, compareAtPrice: 3999,
    description: "A versatile cotton overshirt made for easy layering.", image: image("photo-1591047139829-d91aecb6caea", "Neutral overshirt"),
    sizes: ["S", "M", "L", "XL"], color: "Olive", stock: [5, 8, 8, 4], tags: ["layering", "new"], featured: false,
  },
  {
    name: "Minimal Leather Sneakers", brand: "Nike", category: "Sneakers", price: 4299, compareAtPrice: 5999,
    description: "Clean low-top sneakers designed to work with everyday outfits.", image: image("photo-1600185365926-3a2ce3cdb9eb", "Minimal low top sneakers"),
    sizes: ["7", "8", "9", "10"], color: "White", stock: [3, 7, 10, 5], tags: ["sneakers", "basics"], featured: false,
  },
  {
    name: "Everyday Graphic Tee", brand: "Puma", category: "Streetwear", price: 1299, compareAtPrice: 1799,
    description: "A soft cotton graphic tee with a relaxed fit.", image: image("photo-1523398002811-999ca8dec234", "Casual streetwear t-shirt"),
    sizes: ["S", "M", "L", "XL"], color: "Cream", stock: [9, 12, 7, 3], tags: ["t-shirts", "basics"], featured: false,
  },
  {
    name: "Classic Denim Jacket", brand: "Levi's", category: "Denim", price: 4999, compareAtPrice: 6999,
    description: "A timeless denim jacket with a comfortable, easy-to-layer fit.", image: image("photo-1543076447-215ad9ba6923", "Classic denim jacket"),
    sizes: ["S", "M", "L", "XL"], color: "Blue", stock: [2, 5, 6, 3], tags: ["denim", "outerwear"], featured: false,
  },
  {
    name: "Retro Court Sneakers", brand: "Adidas", category: "Sneakers", price: 5499, compareAtPrice: 7499,
    description: "A retro-inspired court silhouette with soft neutral detailing.", image: image("photo-1495555961986-6d4c1ecb7be3", "Retro court sneakers"),
    sizes: ["7", "8", "9", "10"], color: "Grey", stock: [4, 8, 8, 4], tags: ["sneakers", "classic"], featured: false,
  },
  {
    name: "Relaxed Utility Jacket", brand: "Zara", category: "Essentials", price: 4599, compareAtPrice: 6299,
    description: "A lightweight utility jacket with a relaxed layered shape.", image: image("photo-1551028719-00167b16eac5", "Neutral casual jacket"),
    sizes: ["S", "M", "L", "XL"], color: "Stone", stock: [3, 5, 6, 2], tags: ["outerwear", "utility"], featured: false,
  },
  {
    name: "Relaxed Fit Cotton Hoodie", brand: "Nike", category: "Streetwear", price: 3499, compareAtPrice: 4799,
    description: "A soft fleece hoodie with a roomy fit for daily wear.", image: image("photo-1556821840-3a63f95609a7", "Relaxed cotton hoodie"),
    sizes: ["S", "M", "L", "XL"], color: "Charcoal", stock: [5, 9, 8, 4], tags: ["hoodies", "trending"], featured: false,
  },
];

async function findOrCreateBySlug(Model, fields) {
  const slug = slugify(fields.name);
  let record = await Model.findOne({ slug });
  if (!record) {
    try {
      record = await Model.create({ ...fields, slug });
    } catch (error) {
      if (error.code !== 11000) throw error;
      record = await Model.findOne({ slug });
    }
  }
  return record;
}

async function seedDemoProducts() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing.");
  await mongoose.connect(process.env.MONGODB_URI);

  const categoryByName = new Map();
  for (const fields of categories) {
    const category = await findOrCreateBySlug(Category, fields);
    categoryByName.set(fields.name, category._id);
  }

  const brandByName = new Map();
  for (const fields of brands) {
    const brand = await findOrCreateBySlug(Brand, fields);
    brandByName.set(fields.name, brand._id);
  }

  let created = 0;
  let skipped = 0;
  for (const [productIndex, spec] of productSpecs.entries()) {
    const slug = slugify(spec.name);
    if (await Product.exists({ slug })) {
      skipped += 1;
      continue;
    }

    const variants = spec.sizes.map((size, index) => ({
      sku: `TH-DEMO-${String(productIndex + 1).padStart(2, "0")}-${size.replace(/[^A-Z0-9]/gi, "")}`,
      size,
      color: spec.color,
      stock: spec.stock[index],
      lowStockThreshold: 3,
    }));

    const existingSku = await Product.exists({ "variants.sku": { $in: variants.map((variant) => variant.sku) } });
    if (existingSku) {
      console.warn(`Skipped ${spec.name}: one or more demo SKUs already exist.`);
      skipped += 1;
      continue;
    }

    await Product.create({
      name: spec.name,
      slug,
      description: spec.description,
      price: spec.price,
      compareAtPrice: spec.compareAtPrice,
      category: categoryByName.get(spec.category),
      brand: brandByName.get(spec.brand),
      images: [spec.image],
      variants,
      status: "active",
      featured: spec.featured,
      tags: [...spec.tags, "demo-seed"],
    });
    created += 1;
  }

  console.log(`Demo catalog seed complete. Created ${created} products; skipped ${skipped} existing products.`);
  console.log("Seed-created products are tagged demo-seed and can be identified or archived from the admin panel.");
}

seedDemoProducts()
  .catch((error) => {
    console.error("Demo catalog seeding failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
