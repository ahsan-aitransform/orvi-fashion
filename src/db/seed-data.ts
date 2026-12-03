// Seed catalogue. Prices are in rupees here; the seed script converts them to paisa.
// Generated once from the original mock catalogue. Edit freely.

export const seedCategories = [
  {
    slug: "sneakers",
    name: "Sneakers",
  },
  {
    slug: "heels",
    name: "Heels",
  },
  {
    slug: "boots",
    name: "Boots",
  },
  {
    slug: "loafers",
    name: "Loafers",
  },
  {
    slug: "sandals",
    name: "Sandals",
  },
  {
    slug: "kids",
    name: "Kids",
  },
];

export interface SeedProduct {
  slug: string;
  name: string;
  brand: string;
  category: string;
  gender: "women" | "men" | "kids" | "unisex";
  price: number;
  compareAtPrice?: number;
  colors: { name: string; hex: string }[];
  sizes: number[];
  isNew?: boolean;
  isBestSeller?: boolean;
  description: string;
  details: string[];
  images: string[];
}

export const seedProducts: SeedProduct[] = [
  {
    slug: "aurelia-leather-sneaker",
    name: "Aurelia Leather Sneaker",
    brand: "Orvi Studio",
    category: "sneakers",
    gender: "unisex",
    price: 8990,
    colors: [
      {
        name: "Ivory",
        hex: "#F3EEE4",
      },
      {
        name: "Navy",
        hex: "#1C2635",
      },
    ],
    sizes: [37, 38, 39, 40, 41, 42, 43, 44],
    isBestSeller: true,
    description:
      "A clean, low-profile sneaker in soft full-grain leather with a cushioned footbed and a subtle gold heel accent.",
    details: [
      "Full-grain leather upper",
      "Cushioned memory-foam insole",
      "Stitched rubber cupsole",
      "Breathable leather lining",
    ],
    images: [
      "/images/products/aurelia-leather-sneaker-1.svg",
      "/images/products/aurelia-leather-sneaker-2.svg",
      "/images/products/aurelia-leather-sneaker-3.svg",
    ],
  },
  {
    slug: "noor-court-runner",
    name: "Noor Court Runner",
    brand: "Orvi Sport",
    category: "sneakers",
    gender: "men",
    price: 7490,
    compareAtPrice: 9490,
    colors: [
      {
        name: "Slate",
        hex: "#5B6472",
      },
      {
        name: "Sand",
        hex: "#D9CBB3",
      },
    ],
    sizes: [40, 41, 42, 43, 44, 45, 46],
    description: "Lightweight everyday runner with a knit-and-suede upper and responsive EVA midsole.",
    details: ["Knit and suede upper", "EVA midsole", "Removable insole", "Grippy rubber outsole"],
    images: [
      "/images/products/noor-court-runner-1.svg",
      "/images/products/noor-court-runner-2.svg",
      "/images/products/noor-court-runner-3.svg",
    ],
  },
  {
    slug: "zara-satin-stiletto",
    name: "Zara Satin Stiletto",
    brand: "Orvi Atelier",
    category: "heels",
    gender: "women",
    price: 11990,
    colors: [
      {
        name: "Champagne",
        hex: "#C8A45D",
      },
      {
        name: "Midnight",
        hex: "#121A26",
      },
    ],
    sizes: [36, 37, 38, 39, 40, 41],
    isNew: true,
    isBestSeller: true,
    description: "An evening stiletto in lustrous satin with a pointed toe and a padded, all-night comfort insole.",
    details: ["Satin upper", "90 mm heel", "Padded leather insole", "Non-slip heel tip"],
    images: [
      "/images/products/zara-satin-stiletto-1.svg",
      "/images/products/zara-satin-stiletto-2.svg",
      "/images/products/zara-satin-stiletto-3.svg",
    ],
  },
  {
    slug: "mehr-block-heel-pump",
    name: "Mehr Block Heel Pump",
    brand: "Orvi Atelier",
    category: "heels",
    gender: "women",
    price: 9490,
    colors: [
      {
        name: "Rosewood",
        hex: "#8E4B4B",
      },
      {
        name: "Nude",
        hex: "#D8B79A",
      },
    ],
    sizes: [36, 37, 38, 39, 40, 41],
    description: "A softly squared pump on a stable 60 mm block heel, made for long days and formal evenings.",
    details: ["Suede upper", "60 mm block heel", "Cushioned footbed", "Leather lining"],
    images: [
      "/images/products/mehr-block-heel-pump-1.svg",
      "/images/products/mehr-block-heel-pump-2.svg",
      "/images/products/mehr-block-heel-pump-3.svg",
    ],
  },
  {
    slug: "sahara-chelsea-boot",
    name: "Sahara Chelsea Boot",
    brand: "Orvi Studio",
    category: "boots",
    gender: "men",
    price: 14990,
    colors: [
      {
        name: "Tobacco",
        hex: "#7A5C24",
      },
      {
        name: "Black",
        hex: "#1E1E22",
      },
    ],
    sizes: [40, 41, 42, 43, 44, 45, 46],
    isNew: true,
    description: "A timeless Chelsea boot in waxed suede with elastic side gores and a Goodyear-welted sole.",
    details: ["Waxed suede upper", "Elastic side panels", "Goodyear-welted sole", "Pull tab"],
    images: [
      "/images/products/sahara-chelsea-boot-1.svg",
      "/images/products/sahara-chelsea-boot-2.svg",
      "/images/products/sahara-chelsea-boot-3.svg",
    ],
  },
  {
    slug: "laila-ankle-boot",
    name: "Laila Ankle Boot",
    brand: "Orvi Atelier",
    category: "boots",
    gender: "women",
    price: 12490,
    compareAtPrice: 15990,
    colors: [
      {
        name: "Taupe",
        hex: "#9C8E7E",
      },
      {
        name: "Navy",
        hex: "#1C2635",
      },
    ],
    sizes: [36, 37, 38, 39, 40, 41],
    description: "A sleek ankle boot with a hidden zip and a gentle stacked heel. Winter-ready, endlessly wearable.",
    details: ["Nubuck upper", "Inside zip", "45 mm stacked heel", "Warm lining"],
    images: [
      "/images/products/laila-ankle-boot-1.svg",
      "/images/products/laila-ankle-boot-2.svg",
      "/images/products/laila-ankle-boot-3.svg",
    ],
  },
  {
    slug: "regent-penny-loafer",
    name: "Regent Penny Loafer",
    brand: "Orvi Atelier",
    category: "loafers",
    gender: "men",
    price: 10990,
    colors: [
      {
        name: "Cognac",
        hex: "#8A5A2B",
      },
      {
        name: "Black",
        hex: "#1E1E22",
      },
    ],
    sizes: [40, 41, 42, 43, 44, 45, 46],
    isBestSeller: true,
    description: "Hand-finished penny loafer in polished calf leather with a brass-toned trim and leather sole.",
    details: ["Polished calf leather", "Hand-stitched apron", "Leather sole with rubber heel", "Blake construction"],
    images: [
      "/images/products/regent-penny-loafer-1.svg",
      "/images/products/regent-penny-loafer-2.svg",
      "/images/products/regent-penny-loafer-3.svg",
    ],
  },
  {
    slug: "inaya-suede-loafer",
    name: "Inaya Suede Loafer",
    brand: "Orvi Studio",
    category: "loafers",
    gender: "women",
    price: 8490,
    colors: [
      {
        name: "Sage",
        hex: "#8C9A82",
      },
      {
        name: "Sand",
        hex: "#D9CBB3",
      },
    ],
    sizes: [36, 37, 38, 39, 40, 41],
    isNew: true,
    description: "A soft, unstructured suede loafer that moulds to your foot. Pairs with everything.",
    details: ["Suede upper", "Flexible construction", "Cushioned insole", "Rubber outsole"],
    images: [
      "/images/products/inaya-suede-loafer-1.svg",
      "/images/products/inaya-suede-loafer-2.svg",
      "/images/products/inaya-suede-loafer-3.svg",
    ],
  },
  {
    slug: "sana-strappy-sandal",
    name: "Sana Strappy Sandal",
    brand: "Orvi Atelier",
    category: "sandals",
    gender: "women",
    price: 6490,
    compareAtPrice: 7990,
    colors: [
      {
        name: "Gold",
        hex: "#C8A45D",
      },
      {
        name: "Ivory",
        hex: "#E9E2D4",
      },
    ],
    sizes: [36, 37, 38, 39, 40, 41],
    description: "Delicate crossover straps on a padded flat sole. Effortless for summer and festive days.",
    details: ["Metallic leather straps", "Padded footbed", "Adjustable ankle strap", "Rubber sole"],
    images: [
      "/images/products/sana-strappy-sandal-1.svg",
      "/images/products/sana-strappy-sandal-2.svg",
      "/images/products/sana-strappy-sandal-3.svg",
    ],
  },
  {
    slug: "kohsar-slide",
    name: "Kohsar Comfort Slide",
    brand: "Orvi Sport",
    category: "sandals",
    gender: "men",
    price: 4490,
    colors: [
      {
        name: "Navy",
        hex: "#1C2635",
      },
      {
        name: "Olive",
        hex: "#5E6B4A",
      },
    ],
    sizes: [40, 41, 42, 43, 44, 45, 46],
    description: "A contoured slide with a soft leather strap and a shock-absorbing footbed.",
    details: ["Leather strap", "Contoured footbed", "Lightweight EVA sole", "Water resistant"],
    images: [
      "/images/products/kohsar-slide-1.svg",
      "/images/products/kohsar-slide-2.svg",
      "/images/products/kohsar-slide-3.svg",
    ],
  },
  {
    slug: "tiny-star-velcro-sneaker",
    name: "Tiny Star Velcro Sneaker",
    brand: "Orvi Petite",
    category: "kids",
    gender: "kids",
    price: 4990,
    colors: [
      {
        name: "Sky",
        hex: "#7FA3C4",
      },
      {
        name: "Blush",
        hex: "#D9A5A0",
      },
    ],
    sizes: [28, 29, 30, 31, 32, 33, 34, 35],
    isBestSeller: true,
    description: "Easy on, easy off. A cushioned velcro sneaker built for playground adventures.",
    details: ["Single velcro strap", "Padded collar", "Flexible rubber sole", "Washable insole"],
    images: [
      "/images/products/tiny-star-velcro-sneaker-1.svg",
      "/images/products/tiny-star-velcro-sneaker-2.svg",
      "/images/products/tiny-star-velcro-sneaker-3.svg",
    ],
  },
  {
    slug: "little-prince-loafer",
    name: "Little Prince Loafer",
    brand: "Orvi Petite",
    category: "kids",
    gender: "kids",
    price: 5490,
    compareAtPrice: 6490,
    colors: [
      {
        name: "Navy",
        hex: "#1C2635",
      },
      {
        name: "Tan",
        hex: "#A47A4A",
      },
    ],
    sizes: [28, 29, 30, 31, 32, 33, 34, 35],
    isNew: true,
    description: "A smart mini loafer for weddings, Eid and every special occasion.",
    details: ["Soft leather upper", "Elasticated sides", "Cushioned insole", "Non-slip sole"],
    images: [
      "/images/products/little-prince-loafer-1.svg",
      "/images/products/little-prince-loafer-2.svg",
      "/images/products/little-prince-loafer-3.svg",
    ],
  },
  {
    slug: "eid-embellished-sandal",
    name: "Gul Embellished Sandal",
    brand: "Orvi Atelier",
    category: "sandals",
    gender: "women",
    price: 7990,
    colors: [
      {
        name: "Champagne",
        hex: "#D8BE86",
      },
      {
        name: "Maroon",
        hex: "#6E2430",
      },
    ],
    sizes: [36, 37, 38, 39, 40, 41],
    isNew: true,
    description: "Hand-embellished straps on a low wedge, made for festive evenings.",
    details: ["Hand-embellished straps", "25 mm wedge", "Padded footbed", "Buckle closure"],
    images: [
      "/images/products/eid-embellished-sandal-1.svg",
      "/images/products/eid-embellished-sandal-2.svg",
      "/images/products/eid-embellished-sandal-3.svg",
    ],
  },
  {
    slug: "hunza-high-top",
    name: "Hunza High-Top",
    brand: "Orvi Sport",
    category: "sneakers",
    gender: "men",
    price: 9990,
    colors: [
      {
        name: "Midnight",
        hex: "#121A26",
      },
      {
        name: "Stone",
        hex: "#B9B2A6",
      },
    ],
    sizes: [40, 41, 42, 43, 44, 45, 46],
    isNew: true,
    description: "A street-ready high-top in tumbled leather with a padded ankle collar.",
    details: ["Tumbled leather upper", "Padded ankle collar", "Vulcanised sole", "Metal eyelets"],
    images: [
      "/images/products/hunza-high-top-1.svg",
      "/images/products/hunza-high-top-2.svg",
      "/images/products/hunza-high-top-3.svg",
    ],
  },
  {
    slug: "amal-kitten-heel",
    name: "Amal Kitten Heel",
    brand: "Orvi Atelier",
    category: "heels",
    gender: "women",
    price: 8990,
    compareAtPrice: 10990,
    colors: [
      {
        name: "Navy",
        hex: "#2A3850",
      },
      {
        name: "Pearl",
        hex: "#E9E2D4",
      },
    ],
    sizes: [36, 37, 38, 39, 40, 41],
    description:
      "A refined slingback on a 40 mm kitten heel: polished enough for the office, comfortable for the evening.",
    details: ["Patent leather upper", "40 mm kitten heel", "Adjustable slingback", "Leather insole"],
    images: [
      "/images/products/amal-kitten-heel-1.svg",
      "/images/products/amal-kitten-heel-2.svg",
      "/images/products/amal-kitten-heel-3.svg",
    ],
  },
  {
    slug: "little-trek-boot",
    name: "Little Trek Boot",
    brand: "Orvi Petite",
    category: "boots",
    gender: "kids",
    price: 6490,
    colors: [
      {
        name: "Chestnut",
        hex: "#7A4E2E",
      },
      {
        name: "Grey",
        hex: "#6F7682",
      },
    ],
    sizes: [28, 29, 30, 31, 32, 33, 34, 35],
    description: "A sturdy mini boot with a side zip and warm lining for chilly school mornings.",
    details: ["Suede upper", "Side zip", "Warm fleece lining", "Lug rubber sole"],
    images: [
      "/images/products/little-trek-boot-1.svg",
      "/images/products/little-trek-boot-2.svg",
      "/images/products/little-trek-boot-3.svg",
    ],
  },
];
