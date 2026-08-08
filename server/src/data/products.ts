// Product catalog served from GET /api/products.
//
// This mirrors the storefront's bundled fallback catalog in lib/catalog.ts.
// Keep the two in sync: the storefront grids read products (incl. `slug`) from
// this API, while product detail pages are statically generated from
// lib/catalog.ts using the same slugs. Move this into a database table for
// production so the catalog can be edited without redeploying.
//
// NOTE: prices are intentionally 0 ("price on request") until the official
// price list is provided.

export interface ProductVariantOption {
  id: string
  labelUa: string
  labelRu: string
  labelEn: string
}

export interface ProductVariantGroup {
  id: string
  labelUa: string
  labelRu: string
  labelEn: string
  options: ProductVariantOption[]
}

export interface Product {
  id: string
  /** URL slug used by /product/[slug]. Must match lib/catalog.ts. */
  slug: string
  name: string
  nameUa: string
  nameRu: string
  price: number
  originalPrice?: number
  category: string
  categoryUa: string
  categoryRu: string
  description: string
  descriptionUa: string
  descriptionRu: string
  specifications: Record<string, string>
  specificationsUa: Record<string, string>
  specificationsRu: Record<string, string>
  images: string[]
  isNew?: boolean
  /** Position of this product inside the homepage "New Arrivals" block. */
  newSortOrder?: number
  inStock: boolean
  /** Optional selectable variants (color, thickness, cover, ...). Mirror of lib/catalog.ts. */
  variants?: ProductVariantGroup[]
  /** Optional per-variant image sets keyed by option id. Mirror of lib/catalog.ts. */
  variantImages?: Record<string, string[]>
  /**
   * Optional per-variant prices (option-level and combination-level), keyed by
   * STABLE ids. See server/src/lib/variantPricing.ts for the shape and the
   * resolution order (combination > option > base price > price-on-request).
   */
  variantPrices?: import("../lib/variantPricing.js").VariantPrices
}

/* ----------------------- Variant definitions (mirror lib/catalog.ts) ----------------------- */
const VARIANT_COLOR_BLACK_OLIVE: ProductVariantGroup = {
  id: "color",
  labelUa: "Колір",
  labelRu: "Цвет",
  labelEn: "Color",
  options: [
    { id: "black", labelUa: "Чорний", labelRu: "Чёрный", labelEn: "Black" },
    { id: "olive-green", labelUa: "Olive Green", labelRu: "Olive Green", labelEn: "Olive Green" },
  ],
}

const VARIANT_THICKNESS_12_15: ProductVariantGroup = {
  id: "thickness",
  labelUa: "Товщина",
  labelRu: "Толщина",
  labelEn: "Thickness",
  options: [
    { id: "12mm", labelUa: "12 мм", labelRu: "12 мм", labelEn: "12 mm" },
    { id: "15mm", labelUa: "15 мм", labelRu: "15 мм", labelEn: "15 mm" },
  ],
}

const VARIANT_RUG_COLOR_BLACK_OLIVE: ProductVariantGroup = {
  id: "rug-color",
  labelUa: "Колір килима",
  labelRu: "Цвет коврика",
  labelEn: "Mat color",
  options: [
    { id: "black", labelUa: "Чорний", labelRu: "Чёрный", labelEn: "Black" },
    { id: "olive-green", labelUa: "Olive Green", labelRu: "Olive Green", labelEn: "Olive Green" },
  ],
}

const VARIANT_COVER_MULTICAM_PIXEL: ProductVariantGroup = {
  id: "cover",
  labelUa: "Чохол",
  labelRu: "Чехол",
  labelEn: "Cover",
  options: [
    { id: "multicam", labelUa: "Мультикам", labelRu: "Мультикам", labelEn: "Multicam" },
    { id: "pixel", labelUa: "Піксель", labelRu: "Пиксель", labelEn: "Pixel" },
  ],
}

const VARIANT_COVER_PIXEL_MULTICAM: ProductVariantGroup = {
  id: "cover",
  labelUa: "Чохол",
  labelRu: "Чехол",
  labelEn: "Cover",
  options: [
    { id: "pixel", labelUa: "Піксель", labelRu: "Пиксель", labelEn: "Pixel" },
    { id: "multicam", labelUa: "Мультикам", labelRu: "Мультикам", labelEn: "Multicam" },
  ],
}

const VARIANT_GYM_COLOR: ProductVariantGroup = {
  id: "color",
  labelUa: "Колір",
  labelRu: "Цвет",
  labelEn: "Color",
  options: [
    { id: "yellow-blue", labelUa: "Жовто-синій", labelRu: "Жёлто-синий", labelEn: "Yellow-Blue" },
    { id: "yellow-red", labelUa: "Жовто-червоний", labelRu: "Жёлто-красный", labelEn: "Yellow-Red" },
    { id: "red-green", labelUa: "Червоно-зелений", labelRu: "Красно-зелёный", labelEn: "Red-Green" },
  ],
}

const CATEGORY_ROLL = {
  category: "roll-mats",
  categoryUa: "Каремати рулонні Army",
  categoryRu: "Карематы рулонные Army",
}
const CATEGORY_FOLDING = {
  category: "folding-mats",
  categoryUa: "Каремати та матраци розкладні Army",
  categoryRu: "Карематы и матрацы раскладные Army",
}
const CATEGORY_SEATS = {
  category: "field-seats",
  categoryUa: "Сидіння польові Army",
  categoryRu: "Сиденья полевые Army",
}

// Roll mats — real product photos only (mirror of lib/catalog.ts). Each model
// uses its own optimized preview/main image first, followed by that folder's
// main + gallery photos. The old category placeholder paths
// (/images/products/army-l0-*, /images/products/army-l1-*) were removed: they
// showed unrelated/gym/forest photos and must never map to these real products.
const REAL = (folder: string, galleryCount: number): string[] => {
  const base = `/images/products-real/${folder}`
  const imgs = [`${base}/main.webp`]
  for (let i = 1; i <= galleryCount; i++) imgs.push(`${base}/gallery-${i}.webp`)
  return imgs
}
const REAL_WITH_PREVIEW = (folder: string, previewFile: string, galleryCount: number): string[] => [
  `/images/products-real/${folder}/${previewFile}`,
  ...REAL(folder, galleryCount),
]
const ROLL_IMAGES_L1_STANDARD = REAL_WITH_PREVIEW("army-l1-standard", "preview-00114.webp", 4)
const ROLL_IMAGES_L1_TACTICAL = REAL_WITH_PREVIEW("army-l1-tactical", "preview-00042.webp", 4)
const ROLL_IMAGES_L1_COVER = REAL_WITH_PREVIEW("army-l1-cover", "preview-00084.webp", 4)
// Gymnastic mat L0 uses its own gym-mat photos only — never the roll/tourist
// placeholder paths. main.webp is primary; gallery-1..8 follow.
const GYM_MAT_L0_IMAGES = REAL("gym-mat-l0", 8)

// Per-variant photo galleries for the roll mats (mirror of lib/catalog.ts).
// Selecting a color/cover shows ONLY the matching photos, never a mix.
const VG = (folder: string, group: string, files: string[]): string[] =>
  files.map((f) => `/images/products-real/${folder}/variant-galleries/${group}/${f}`)
const VG_L1_STD_BLACK = VG("army-l1-standard", "black", ["photo-00019.jpg", "photo-00102.jpg"])
const VG_L1_STD_OLIVE = VG("army-l1-standard", "olive-green", ["photo-00108.jpg", "photo-00109.jpg"])
// photo-00035 shows the dark/black foam mat (only the straps are olive) → Black.
const VG_L1_TAC_BLACK = VG("army-l1-tactical", "black", ["photo-00118.jpg", "photo-00035.jpg"])
const VG_L1_TAC_OLIVE = VG("army-l1-tactical", "olive-green", ["photo-00121.jpg", "photo-00122.jpg"])
const VG_L1_COVER_MULTICAM = VG("army-l1-cover", "multicam", ["photo-00081.jpg", "photo-00082.jpg"])
const VG_L1_COVER_PIXEL = VG("army-l1-cover", "pixel", ["photo-00148.jpg", "photo-00150.jpg"])
// Tourist Army L0 — single Black colorway gallery appended after preview/main.
const VG_L0_TOURIST_BLACK = VG("army-l0-tourist", "black", [
  "photo-00045.jpg",
  "photo-00128.jpg",
  "photo-00130.jpg",
  "photo-00133.jpg",
])
const ROLL_IMAGES_L0_TOURIST = [...REAL_WITH_PREVIEW("army-l0-tourist", "preview-00131.webp", 4), ...VG_L0_TOURIST_BLACK]
// Folding mat in cover — real client archive photos (КАРМЕАТ РОЗКЛАДНОЙ.zip),
// mirror of lib/catalog.ts. main-real.webp (the "Титульне фото" studio shot of the
// folded mat) is the primary/preview image; the remaining real archive photos
// follow in the gallery. No category placeholder or AI/generated image; the
// site-under-construction screenshot from the archive is intentionally excluded.
const FOLDING_IMAGES = [
  "/images/products-real/folding-mat-cover/main-real.webp",
  "/images/products-real/folding-mat-cover/gallery-1.webp",
  "/images/products-real/folding-mat-cover/gallery-2.webp",
  "/images/products-real/folding-mat-cover/gallery-3.webp",
  "/images/products-real/folding-mat-cover/gallery-4.webp",
  "/images/products-real/folding-mat-cover/gallery-5.webp",
]
// Real studio photos for the four field-seat products (mirror of lib/catalog.ts).
// preview-* is the primary/card image; gallery-* follow. Cover-specific filtering
// (Піксель/Мультикам) is handled on the frontend via lib/catalog.ts variantImages.
const FS_SEAT = (folder: string, files: string[]): string[] =>
  files.map((f) => `/images/products-real/${folder}/${f}`)
// Real studio photos (mirror of lib/catalog.ts). Each product uses its own folder
// so the mattress, 2x-folding seat and MOLLE seat all show distinct real photos —
// no category placeholder or AI/generated (army-l0-outdoor / hero) images.
const FIELD_FOLDING_MATTRESS_IMAGES = FS_SEAT("field-folding-mattress", [
  "main.webp",
  "gallery-1.webp",
  "gallery-2.webp",
  "gallery-3.webp",
  "gallery-4.webp",
])
const FIELD_SEAT_2X_IMAGES = FS_SEAT("field-seat-2x-folding", [
  "gallery-2.webp",
  "main.webp",
  "gallery-1.webp",
  "gallery-3.webp",
  "gallery-4.webp",
])
const FIELD_SEAT_MOLLE_IMAGES = FS_SEAT("field-seat-molle", [
  "gallery-2.webp",
  "gallery-1.webp",
  "main.webp",
])
const SEAT_STANDARD_IMAGES = FS_SEAT("field-seat-standard", [
  "preview-00062.webp",
  "gallery-00058.webp",
  "gallery-00059.webp",
  "gallery-00060.webp",
  "gallery-00061.webp",
])
const SEAT_STANDARD_PLUS_IMAGES = FS_SEAT("field-seat-standard-plus", [
  "preview-00057.webp",
  "gallery-00052.webp",
  "gallery-00051.webp",
  "gallery-00053.webp",
  "gallery-00055.webp",
])
// Per-cover galleries for the standard seats (mirror of lib/catalog.ts) so the
// Піксель / Мультикам switch shows only the matching cover photos.
// Standard: 00059/00060 = Pixel, 00061 = Multicam.
const SEAT_STD_PIXEL = FS_SEAT("field-seat-standard", ["gallery-00059.webp", "gallery-00060.webp"])
const SEAT_STD_MULTICAM = FS_SEAT("field-seat-standard", ["gallery-00061.webp"])
// Standard+: 00051/00052 = Pixel, 00053/00055 = Multicam.
const SEAT_STD_PLUS_PIXEL = FS_SEAT("field-seat-standard-plus", ["gallery-00052.webp", "gallery-00051.webp"])
const SEAT_STD_PLUS_MULTICAM = FS_SEAT("field-seat-standard-plus", ["gallery-00053.webp", "gallery-00055.webp"])
const SEAT_INSULATED_IMAGES = FS_SEAT("field-seat-insulated", [
  // Exact client-specified gallery: preview-00256 primary, gallery-00257 second.
  // gallery-00140 and the white/studio shots (gallery-00064 / 00063) are not used.
  "preview-00256.webp",
  "gallery-00257.webp",
])
const SEAT_INSULATED_L1_IMAGES = FS_SEAT("field-seat-insulated-l1", [
  // Client-requested primary: gallery-00065.webp (black L1 seat, white bg,
  // front + fastex centered). Remaining photos follow it. Reorder only.
  "gallery-00065.webp",
  "preview-00001122.webp",
  "gallery-00141.webp",
  "gallery-00066.webp",
])
// Field seat insulated L2 — client archive photos (army l1.zip). main-00566
// (white bg) is the primary/preview image; gallery-* follow. Mirror of lib/catalog.ts.
const SEAT_INSULATED_L2_IMAGES = FS_SEAT("field-seat-insulated-l2", [
  "main-00566.webp",
  "gallery-01.webp",
  "gallery-02.webp",
  "gallery-03.webp",
  "gallery-04.webp",
])

/* ---------------- Sleeping bags (Спальні мішки Army) — mirror of lib/catalog.ts --------------- */
// 6 temperature-rated models sharing size (LARGE/MEDIUM/SMALL) + color
// (Сірий/Зелений) variants. Green studio photos are the default catalog gallery;
// per-color galleries are exposed via variantImages (gray → gray photos,
// green → green photos) so the API-served DB products switch colorways correctly
// without mixing — mirror of lib/catalog.ts.
const CATEGORY_SLEEPING_BAGS = {
  category: "sleeping-bags",
  categoryUa: "Спальні мішки Army",
  categoryRu: "Спальные мешки Army",
}
const SB_GREEN_IMAGES = ["main.webp", ...Array.from({ length: 9 }, (_, i) => `gallery-${i + 1}.webp`)].map(
  (f) => `/images/products-real/sleeping-bags/green/${f}`,
)
const SB_GRAY_IMAGES = ["main.webp", ...Array.from({ length: 12 }, (_, i) => `gallery-${i + 1}.webp`)].map(
  (f) => `/images/products-real/sleeping-bags/gray/${f}`,
)
const VARIANT_SB_SIZE: ProductVariantGroup = {
  id: "size",
  labelUa: "Розмір",
  labelRu: "Размер",
  labelEn: "Size",
  options: [
    { id: "large", labelUa: "LARGE", labelRu: "LARGE", labelEn: "LARGE" },
    { id: "medium", labelUa: "MEDIUM", labelRu: "MEDIUM", labelEn: "MEDIUM" },
    { id: "small", labelUa: "SMALL", labelRu: "SMALL", labelEn: "SMALL" },
  ],
}
const VARIANT_SB_COLOR: ProductVariantGroup = {
  id: "color",
  labelUa: "Колір",
  labelRu: "Цвет",
  labelEn: "Color",
  options: [
    { id: "gray", labelUa: "Сірий", labelRu: "Серый", labelEn: "Gray" },
    { id: "green", labelUa: "Зелений", labelRu: "Зелёный", labelEn: "Green" },
  ],
}
const SB_DESC_EN =
  "Army sleeping bag is designed for field use, tourism, camping, evacuation tasks, and outdoor activities. The model has a practical construction, comfortable shape, and is available in several sizes and colors."
const SB_DESC_UA =
  "Спальний мішок Army призначений для використання в польових умовах, під час туризму, кемпінгу, евакуаційних задач та активного відпочинку. Модель має практичну конструкцію, зручну форму та доступна у кількох розмірах і кольорах."
const SB_DESC_RU =
  "Спальный мешок Army предназначен для использования в полевых условиях, туризме, кемпинге, эвакуационных задачах и активном отдыхе. Модель имеет практичную конструкцию, удобную форму и доступна в нескольких размерах и цветах."

function makeSleepingBag(opts: { id: string; slug: string; code: string; temp: string }): Product {
  const { id, slug, code, temp } = opts
  return {
    id,
    slug,
    ...CATEGORY_SLEEPING_BAGS,
    name: `Army sleeping bag (${code}) ${temp}`,
    nameUa: `Спальний мішок Army (${code}) ${temp}`,
    nameRu: `Спальный мешок Army (${code}) ${temp}`,
    price: 0,
    description: `${SB_DESC_EN}\n\nTemperature rating: ${temp}.`,
    descriptionUa: `${SB_DESC_UA}\n\nТемпературний режим: ${temp}.`,
    descriptionRu: `${SB_DESC_RU}\n\nТемпературный режим: ${temp}.`,
    specifications: {
      "Model": code,
      "Temperature rating": temp,
      "Size": "LARGE / MEDIUM / SMALL",
      "Color": "Gray / Green",
      "Shape": "Mummy",
      "Purpose": "Field use, tourism, camping",
    },
    specificationsUa: {
      "Модель": code,
      "Температурний режим": temp,
      "Розмір": "LARGE / MEDIUM / SMALL",
      "Колір": "Сірий / Зелений",
      "Форма": "Кокон",
      "Призначення": "Польові умови, туризм, кемпінг",
    },
    specificationsRu: {
      "Модель": code,
      "Температурный режим": temp,
      "Размер": "LARGE / MEDIUM / SMALL",
      "Цвет": "Серый / Зелёный",
      "Форма": "Кокон",
      "Назначение": "Полевые условия, туризм, кемпинг",
    },
    images: SB_GREEN_IMAGES,
    isNew: true,
    inStock: true,
    variants: [VARIANT_SB_SIZE, VARIANT_SB_COLOR],
    variantImages: {
      gray: SB_GRAY_IMAGES,
      green: SB_GREEN_IMAGES,
    },
  }
}

const SLEEPING_BAGS: Product[] = [
  { id: "sleeping-bag-army-s10gc", slug: "sleeping-bag-army-s10gc-c-plus-10-l-plus-5", code: "S10GC", temp: "C+10 L+5" },
  { id: "sleeping-bag-army-ws6gc", slug: "sleeping-bag-army-ws6gc-c-plus-6-l-0", code: "WS6GC", temp: "C+6 L 0" },
  { id: "sleeping-bag-army-ws0gc", slug: "sleeping-bag-army-ws0gc-c-0-l-minus-5", code: "WS0GC", temp: "C 0 L -5" },
  { id: "sleeping-bag-army-w-6gc", slug: "sleeping-bag-army-w-6gc-c-minus-6-l-minus-10", code: "W-6GC", temp: "C -6 L -10" },
  { id: "sleeping-bag-army-w-10gc", slug: "sleeping-bag-army-w-10gc-c-minus-10-l-minus-15", code: "W-10GC", temp: "C -10 L -15" },
  { id: "sleeping-bag-army-s15gb", slug: "sleeping-bag-army-s15gb-c-plus-15-l-plus-10", code: "S15GB", temp: "C+15 L+10" },
].map(makeSleepingBag)

export const products: Product[] = [
  // 1 — Folding mat in cover (folding-mats)
  {
    id: "mat-folding-cover",
    slug: "mat-folding-cover",
    ...CATEGORY_FOLDING,
    name: "Folding Mat in Cover, Dark Green 2000×550×12 mm (15 mm)",
    nameUa: "Килим розкладний в чохлі темно-зелений 2000×550×12 мм (15 мм)",
    nameRu: "Раскладной коврик в чехле тёмно-зелёный 2000×550×12 мм (15 мм)",
    price: 0,
    description:
      "The product is designed to improve comfort during long stays in field conditions. Thanks to its characteristics, it creates reliable thermal and moisture insulation, as well as additional cushioning protection from hard and uneven ground surfaces.\n\nThe mat consists of 10 sections, allowing adjustment of insulation thickness by changing its length. For example, you can create a comfortable headrest by shortening the overall length.\n\nThe mat features a convenient quick-roll and fixation system. It can also be attached to a backpack using the MOLLE system. The fixing straps also serve as comfortable carrying handles.\n\nThe outer cover is made of durable waterproof fabric, so even on wet ground a person feels only dryness and warmth. The MONOISOL filling is completely waterproof and has excellent cushioning properties, allowing the product to maintain its thickness for a long time.\n\nThe product is available in two thickness options: 12 mm and 15 mm. Each has its own advantages. The 15 mm version provides a softer surface and better thermal insulation. The 12 mm version is lighter and more compact, which is especially important for long hikes over rough terrain.",
    descriptionUa:
      "Виріб призначений для підвищення комфорту при тривалому перебуванні в польових умовах. Завдяки своїм характеристикам він створює надійний теплоізоляційний та вологозахисний бар'єр, а також додатковий амортизаційний захист від твердої та нерівної поверхні землі.\n\nКилим складається з 10 секцій, що дозволяє регулювати товщину ізоляції шляхом зміни довжини. Наприклад, можна зробити зручну підкладку під голову, зменшивши загальну довжину.\n\nКилим оснащений зручною системою швидкого згортання та фіксації. Також є можливість кріплення до рюкзака за допомогою системи MOLLE. Лямки-фіксатори одночасно служать зручними ручками для перенесення.\n\nЗовнішній чохол виготовлений з міцної водонепроникної тканини, завдяки чому навіть на вологій землі людина відчуває сухість і тепло. Наповнювач MONOISOL повністю водонепроникний і має високі амортизаційні властивості, тому виріб довго зберігає свою товщину.\n\nАсортимент представлений у двох варіантах товщини: 12 мм та 15 мм. Ко��ен має свої переваги. Модель 15 мм забезпечує м'якішу поверхню та кращу теплоізоляцію, а 12 мм — меншу вагу та компактність, що важливо при тривалих переходах.",
    descriptionRu:
      "Изделие предназначено для повышения комфорта при длительном пребывании в полевых условиях. Благодаря своим характеристикам оно создаёт надёжную тепло- и влагоизоляцию, а также дополнительную амортизационную защиту от твёрдой и неровной поверхности земли.\n\nКоврик состоит из 10 секций, что позволяет регулировать толщину изоляции за счёт изменения длины. Например, можно сделать удобную подушку под голову, уменьшив общую длину изделия.\n\nКоврик оснащён удобной системой быстрого сворачивания и фиксации. Также предусмотрена возможность крепления к рюкзаку с помощью системы MOLLE. Лямки-фиксаторы одновременно выполняют функцию удобных ручек для переноски.\n\nВнешний чехол изготовлен из прочной водонепроницаемой ткани, благодаря чему даже на влажной земле человек ощущает сухость и тепло. Наполнитель MONOISOL полностью водонепроницаем и обладает хорошими амортизирующими свойствами, поэтому изделие долго сохраняет свою толщину.\n\nАссортимент представлен в двух вариантах толщины: 12 мм и 15 мм. Каждый вариант имеет свои преимущества. Модель 15 мм обеспечивает более мягкую поверхность и лучшую теплоизоляцию. Версия 12 мм легче и компактнее, что особенно важно при длительных переходах по пересечённой местности.",
    specifications: {
      "Size": "2000×550×12 mm (15 mm)",
      "Color": "Dark green",
      "Sections": "10",
      "Filling": "MONOISOL (waterproof)",
      "Attachment": "MOLLE system",
      "Cover material": "Durable waterproof fabric",
    },
    specificationsUa: {
      "Розмір": "2000×550×12 мм (15 мм)",
      "Колір": "Темно-зелений",
      "Кількість секцій": "10",
      "Наповнювач": "MONOISOL (водонепроникний)",
      "Кріплення": "Система MOLLE",
      "Матеріал чохла": "Міцна водонепроникна тканина",
    },
    specificationsRu: {
      "Размер": "2000×550×12 мм (15 мм)",
      "Цвет": "Тёмно-зелёный",
      "Количество секций": "10",
      "Наполнитель": "MONOISOL (водонепроницаемый)",
      "Крепление": "Система MOLLE",
      "Материал чехла": "Прочная водонепроницаемая ткань",
    },
    images: FOLDING_IMAGES,
    isNew: true,
    inStock: true,
    variants: [VARIANT_THICKNESS_12_15],
  },

  // 2 ��� Army L1 sleeping mat, standard attachment (roll-mats)
  {
    id: "army-l1-standard",
    slug: "army-l1-standard",
    ...CATEGORY_ROLL,
    name: "Field Insulated Sleeping Mat Army L1, Standard Attachment (1900×600×12/15 mm, Black / Olive Green)",
    nameUa: "Килим спальний польовий ізоляційний Army L1 з стандартним кріпленням (1900×600×12/15 мм, Чорний / Olive Green)",
    nameRu: "Спальный коврик полевой изоляционный Army L1 со стандартным креплением (1900×600×12/15 мм, Чёрный / Olive Green)",
    price: 0,
    description:
      "The product range of Army L1 field insulated sleeping mats offers a wide variety in color, thickness, and attachment type. All products in this line feature a protective laminated surface, which significantly improves their performance characteristics.\n\nThe mats are available in two colors: Black and Olive Green. The increased thickness can be 12 mm or 15 mm. The attachment system is also available in two variants: standard military attachment (two strong polypropylene straps with quick tightening) and improved attachment with an additional handle for convenient carrying or attachment to a backpack.\n\nAlthough these mats have larger dimensions and weight compared to compact models, they significantly increase comfort during long stays in field conditions.",
    descriptionUa:
      "Товарний асортимент спальних польових ізоляційних килимів Army L1 має широку варіацію за кольором, товщиною та видом кріплення. Усі ви��оби цього асортименту мають захисну ламіновану поверхню, що значно підвищує їх експлуатаційні властивості.\n\nВироби представлені у двох кольорах: чорному та Olive Green. Збільшена товщина килимів може бути 12 або 15 мм. Кріплення також доступне у двох варіантах: стандартне армійське кріплення (дві міцні поліпропіленові стрічки з швидким затягуванням) та покращене кріплення з додатковою ручкою для зручного перенесення або кріплення до рюкзака.\n\nНезважаючи на більші габарити та вагу порівняно з компактними моделями, ці килими значно підвищують комфорт при тривалому перебуванні людини в польових умовах.",
    descriptionRu:
      "Товарный ассортимент спальных полевых изоляционных ковриков Army L1 отличается широким выбором по цвету, толщине и типу крепления. Все изделия данной линейки имеют защитную ламинированную поверхность, что существенно повышает их эксплуатационные свойства.\n\nИзделия представлены в двух цветах: чёрном и Olive Green. Увеличенная толщина ковриков может быть 12 или 15 мм. Крепление также доступно в двух вариантах: стандартное армейское (две прочные полипропиленовые ленты с быстрым затягиванием) и улучшенное крепление с дополнительной ручкой для удобного переноса или крепления к рюкзаку.\n\nНесмотря на большие габариты и вес по сравнению с компактными моделями, эти коврики значительно повышают комфорт при длительном пребывании человека в полевых условиях.",
    specifications: {
      "Size": "1900×600×12/15 mm",
      "Color": "Black / Olive Green",
      "Surface": "Laminated",
      "Strap": "Polypropylene, dark green, 25 mm, thickness 2.5 mm, density 13.2 g/m",
      "Buckle": "3-slot, polypropylene/polyamide, 25 mm",
    },
    specificationsUa: {
      "Розмір": "1900×600×12/15 мм",
      "Колір": "Чорний / Olive Green",
      "Поверхня": "Ламінована",
      "Стрічка": "Поліпропіленова, темно-зелена, 25 мм, товщина 2,5 мм, щільність 13,2 г/м.п.",
      "Пряжка": "3-х щілова, поліпропілен/поліамід, 25 мм",
    },
    specificationsRu: {
      "Размер": "1900×600×12/15 мм",
      "Цвет": "Чёрный / Olive Green",
      "Поверхность": "Ламинированная",
      "Лента": "Полипропиленовая, тёмно-зелёная, 25 мм, толщина 2,5 мм, плотность 13,2 г/м.п.",
      "Пряжка": "3-х щелевая, полипропилен/полиамид, 25 мм",
    },
    images: ROLL_IMAGES_L1_STANDARD,
    isNew: true,
    inStock: true,
    variants: [VARIANT_COLOR_BLACK_OLIVE, VARIANT_THICKNESS_12_15],
    variantImages: {
      black: VG_L1_STD_BLACK,
      "olive-green": VG_L1_STD_OLIVE,
    },
  },

  // 3 — Army L1 sleeping mat, tactical attachment (roll-mats)
  {
    id: "army-l1-tactical",
    slug: "army-l1-tactical",
    ...CATEGORY_ROLL,
    name: "Field Insulated Sleeping Mat Army L1, Tactical Attachment (1900×600×12/15 mm, Black / Olive Green)",
    nameUa: "Килим спальний польовий ізоляційний Army L1 з тактичним кріпленням (1900×600×12/15 мм, Чорний / Olive Green)",
    nameRu: "Спальный коврик полевой изоляционный Army L1 с тактическим креплением (1900×600×12/15 мм, Чёрный / Olive Green)",
    price: 0,
    description:
      "The product range of Army L1 field insulated sleeping mats offers a wide variety in color, thickness, and attachment type. All products in this line feature a protective laminated surface, which significantly improves their performance.\n\nThe mats are available in two colors: Black and Olive Green. The increased thickness can be 12 mm or 15 mm. The attachment system is also available in two variants: standard military attachment and improved tactical attachment with an additional handle for convenient carrying or attachment to a backpack or body.\n\nDespite their larger dimensions and weight, these mats significantly increase comfort during long stays in field conditions.",
    descriptionUa:
      "Товарний асортимент спальних польових ізоляційних килимів Army L1 має широку варіацію за кольором, товщиною та видом кріплення. Усі вироби цього асортименту мають захисну ламіновану поверхню, що суттєво підвищує їх експлуатаційні властивості.\n\nВироби представлені у двох кольорах: Чорному та Olive Green. Збільшена товщина килимів може бути 12 або 15 мм. Кріплення також доступне у двох варіантах: стандартне армійське та покращене тактичне кріплення з додатковою ручкою для зручного перенесення або кріплення до рюкзака чи тулуба.\n\nНезважаючи на більші габарити та вагу, ці килими значно покращують комфорт при тривалому перебуванні людини в польових умовах.",
    descriptionRu:
      "Товарный ассортимент спальных полевых изоляционных ковриков Army L1 отличается широким выбором по цвету, толщине и типу крепления. Все изделия данной линейки имеют защитную ламинированную поверхность, что существенно повышает их эксплуатационные свойства.\n\nИзделия представлены в д��ух цветах: чёрном и Olive Green. Увеличенная толщина ковриков может быть 12 или 15 мм. Крепление также доступно в двух вариантах: стандарт��ое армейское и улучшенное тактическое крепление с дополнительной ручкой для удобного переноса или крепления к рюкзаку или телу.\n\nНесмотря на большие габариты и вес, эти коврики значительно повышают комфорт при длительном пребывании человека в полевых условиях.",
    specifications: {
      "Size": "1900×600×12/15 mm",
      "Color": "Black / Olive Green",
      "Surface": "Laminated",
      "Strap": "Polypropylene, dark green, 25 mm and 20 mm, thickness 2.5 mm, density 13.2 and 10.5 g/m",
      "Fastex": "20 mm, dark green",
      "Buckle": "3-slot and 2-slot, dark green",
    },
    specificationsUa: {
      "Розмір": "1900×600×12/15 мм",
      "Колір": "Чорний / Olive Green",
      "Поверхня": "Ламінована",
      "Стрічка": "Поліпропіленова, темно-зелена, 25 мм та 20 мм, товщина 2,5 м��, щільність 13,2 та 10,5 г/м.п.",
      "Фастекс": "20 мм, темно-зелений",
      "Пряжки": "3-х та 2-х щілові, темно-зелені",
    },
    specificationsRu: {
      "Размер": "1900×600×12/15 мм",
      "Цвет": "Чёрный / Olive Green",
      "Поверхность": "Ламинированная",
      "Лента": "Полипропиленовая, тёмно-зелёная, 25 мм и 20 мм, толщина 2,5 мм, плотность 13,2 и 10,5 г/м.п.",
      "Фа��текс": "20 мм, тёмно-зелёный",
      "Пряжки": "3-х и 2-х щелевые, тёмно-зелёные",
    },
    images: ROLL_IMAGES_L1_TACTICAL,
    inStock: true,
    variants: [VARIANT_COLOR_BLACK_OLIVE, VARIANT_THICKNESS_12_15],
    variantImages: {
      black: VG_L1_TAC_BLACK,
      "olive-green": VG_L1_TAC_OLIVE,
    },
  },

  // 4 — Army L1 sleeping mat in Multicam / Pixel baul cover (roll-mats)
  {
    id: "army-l1-baul-cover",
    slug: "army-l1-baul-cover",
    ...CATEGORY_ROLL,
    name: "Field Insulated Sleeping Mat Army L1 (1900×600×15 mm, Black or Olive Green) in Multicam / Pixel Cover",
    nameUa: "Килим спальний польовий ізоляційний Army L1 (1900×600×15 мм, Чорний або Olive Green) в чохлі Мультикам, Піксель",
    nameRu: "Спальный коврик полевой изоляционный Army L1 (1900×600×15 мм, Чёрный или Olive Green) в чехле Мультикам, Пиксель",
    price: 0,
    description:
      "Only 15 mm thick mats, single-side laminated, in Black or Olive Green colors come with baul covers. Instead of traditional straps, a multifunctional baul cover is used.\n\nThis cover can be used not only for transporting the mat, but also as a convenient and reliable tourist bag. It has a cylindrical shape, MOLLE system, and several comfortable carrying handles. The top closes with a waterproof zipper, and the upper part forms an additional protective flap secured with a three-slot buckle. The cover is made of durable, high-wear-resistance fabric. Available colors: Pixel camouflage, Multicam camouflage, or solid dark green.",
    descriptionUa:
      "Чохлами-баулами комплектуються лише килими товщиною 15 мм, ламіновані з однієї сторони, у кольорах Чорний або Olive Green. Замість традиційного кріплення використовується багатофункціональний чохол-баул.\n\nТакий чохол можна використовувати не тільки для транспортування килима, але й як зручну та надійну туристичну сумку. Він має циліндричну форму, систему MOLLE, декілька зручних транспортувальних ручок. Зверху застібається водостійкою блискавкою, а верх утворює додатковий захисний клапан, який фіксується на трищілинну пряжку. Чохол виготовлений з міцної тканини з підвищеною зносостійкістю. Доступні кольори: камуфляж Піксель, камуфляж Мультик��м або однотонний темно-зелений.",
    descriptionRu:
      "Чехлами-баулами комплектуются только коврики толщиной 15 мм, ламинированные с одной стороны, в цветах Чёрный или Olive Green. Вместо традиционного крепления используется многофункциональный чехол-баул.\n\nТакой чехол можно использовать не только для транспортировки коврика, но и как удобную и надёжную туристическую сумку. Он имеет цилиндрическую форму, систему MOLLE и несколько удобных транспортных ручек. Сверху закрывается влагостойкой молнией, а верхняя часть образует дополнительный защитный клапан, который фиксируется на трёхщелевую пряжку. Чехол выполнен из прочной ткани с повышенной износостойкостью. Доступные цвета: камуфляж Пиксель, камуфляж Мультикам или однотонный тёмно-зелёный.",
    specifications: {
      "Mat size": "1900×600×15 mm",
      "Color": "Black / Olive Green",
      "Surface": "Single-side laminated",
      "Cover material": "100% Polyester",
      "Cover max volume": "35 L",
      "Cover colors": "Pixel, Multicam, dark green",
      "Strap": "Polypropylene, 20 mm",
      "Fastex": "30 mm",
      "Buckles": "3-slot and 2-slot",
      "Zipper": "Waterproof, type T7",
    },
    specificationsUa: {
      "Розмір килима": "1900×600×15 мм",
      "Колір": "Чорний / Olive Green",
      "Поверхня": "Ламінована з однієї сторони",
      "Матеріал чохла": "100% поліестер",
      "Макс. об'єм чохла": "35 л",
      "Кольори чохла": "Піксель, Мультикам, темно-зелений",
      "Стрічка": "Поліпропіленова, 20 мм",
      "Фастекс": "30 мм",
      "Пряжки": "3-х та 2-х щілові",
      "Блискавка": "Водонепроникна, тип T7",
    },
    specificationsRu: {
      "Размер коврика": "1900×600×15 мм",
      "Цвет": "Чёрны�� / Olive Green",
      "Поверхность": "Ламинированная с одной стороны",
      "Материал чехла": "100% полиэстер",
      "Макс. объём чехла": "35 л",
      "Цвета чехла": "Пиксель, Мультикам, тёмно-зелёный",
      "Лента": "Полипропиленовая, 20 мм",
      "Фастекс": "30 мм",
      "Пряжки": "3-�� и 2-х щелевые",
      "Молния": "Влагостойкая, тип T7",
    },
    images: ROLL_IMAGES_L1_COVER,
    isNew: true,
    inStock: true,
    variants: [VARIANT_RUG_COLOR_BLACK_OLIVE, VARIANT_COVER_MULTICAM_PIXEL],
    variantImages: {
      multicam: VG_L1_COVER_MULTICAM,
      pixel: VG_L1_COVER_PIXEL,
    },
  },

  // 5 — Gymnastic mat L0 (roll-mats)
  {
    id: "gymnastic-l0",
    slug: "gymnastic-l0",
    ...CATEGORY_ROLL,
    name: "Gymnastic Mat L0 Army (1800×550×12 mm, Two-color)",
    nameUa: "Килимок гімнастичний L0 Army (1800×550×12 мм, двокольоровий)",
    nameRu: "Гимнастический коврик L0 Army (1800×550×12 мм, двухцветный)",
    price: 0,
    description:
      "The product is designed for sports training at home or fitness exercises in gyms. The mat consists of two layers of high-density colored foam polyethylene. The set includes two colorful fixing elastic bands that conveniently secure the mat in the rolled state.\n\nThe ArmY gymnastic mat will be an excellent helper for both children and adults during amateur workouts or active recreation.",
    descriptionUa:
      "Виріб призначений для використання на спортивних тренуваннях вдом�� або при виконанні фітнес-вправ у спортивних залах. Килимок складається з двох різнокольорових шарів спіненого поліетилену підвищеної щільності. У компле��ті є дві фіксуючі гумки барвистого кольору, які зручно фіксують виріб у згорнутому стані.\n\nСпортивний килимок ArmY стане у нагод�� як дітям, так і дорослим під час аматорських тренувань або активного відпочинку.",
    descriptionRu:
      "Изделие предназначено для использования на спортивных тренировках дома или при выполнении фитнес-упражнений в спортивных залах. Коврик состоит из двух разноцветных слоёв вспененного полиэтилена повышенной плотности. В комплекте имеются две цветные фиксирующие резинки, которые удобно фиксируют изделие в свернутом состоянии.\n\nСпортивный коврик ArmY станет отличным помощником как для детей, так и для взрослых при любительских тре��ировках или активном отдыхе.",
    specifications: {
      "Size": "1800×550×12 mm",
      "Color": "Yellow / Red (two-color)",
      "Material": "High-density foam polyethylene",
      "Strap": "Elastic polyester, 30 mm, thickness 1.2 mm, density 25 g/m",
      "Elasticity": "22 parallel silicone bands",
    },
    specificationsUa: {
      "Розмір": "1800×550×12 мм",
      "Колір": "Жовтий / Червоний (двокольоровий)",
      "Матеріал": "Спінений поліетилен підвищеної щільності",
      "Стрічка": "Еластична поліефірна, 30 мм, товщина 1,2 мм, щільність 25 г/м.п.",
      "Пружність": "22 паралельні силіконові гумки",
    },
    specificationsRu: {
      "Размер": "1800×550×12 мм",
      "Цвет": "Жёлтый / Красный (двухцветный)",
      "Материал": "Вспененный полиэтилен повышенной плотности",
      "Лента": "Эластичная полиэфирная, 30 мм, толщина 1,2 мм, плотность 25 г/м.п.",
      "Пружинность": "22 параллельные силиконовые резинки",
    },
    images: GYM_MAT_L0_IMAGES,
    inStock: true,
    variants: [VARIANT_GYM_COLOR],
  },

  // 6 — Tourist mat Army L0 (roll-mats)
  {
    id: "army-l0",
    slug: "army-l0",
    ...CATEGORY_ROLL,
    name: "Tourist Mat Army L0 with Set of Fixing Elastic Bands (Black 1800×550×10 mm)",
    nameUa: "Килимок туристичний Army L0 з комплектом гумок фіксуючих (чорний 1800×550×10 мм)",
    nameRu: "Туристический коврик Army L0 с комплектом фиксирующих резинок (чёрный 1800×550×10 мм)",
    price: 0,
    description:
      "The tourist mat is made of foam polyethylene, which provides a high level of thermal insulation and does not absorb moisture at all. The increased density of the material prevents compression under prolonged load. Additional elastic bands allow quick and convenient fixation of the mat in the rolled state. The mat is designed for use in any field conditions: recreation, fishing, training, etc.",
    descriptionUa:
      "Килимок туристичний виготовлений зі спіненого поліетилену, завдяки чому має високий рівень теплоізоляційних властивостей та повністю не поглинає вологу. Збільшена щільність основного матеріалу перешкоджає усадці при довготривалому навантаженні. Додаткові гумові кріплення дозволяють швидко та зручно фіксувати виріб у згорнутому вигляді. Килимок призначений для використання в будь-яких польових умовах: відпочинок, рибальство, тренування тощо.",
    descriptionRu:
      "Туристический коврик изготовлен из вспененного полиэтилена, благодаря чему обладает высоким уровнем теплоизоляционных свойств и полностью не впитывает влагу. Повышенная плотность основного материала предотвращает усадку при длительной нагрузке. Дополнительны�� резиновые крепления позволяют быстро и удобно фиксировать изделие в свёрнутом виде. Коврик предназначен для использования в любых полевых условиях: отдых, рыбалка, тренировки и т.д.",
    specifications: {
      "Size": "1800×550×10 mm",
      "Color": "Black",
      "Material": "Foam polyethylene",
      "Water absorption": "0%",
      "Strap": "Elastic polyester, black, 25 mm, thickness 1.8–2 mm, density 22 g/m",
      "Elasticity": "25 parallel silicone bands",
    },
    specificationsUa: {
      "Розмір": "1800×550×10 мм",
      "Колір": "Чорний",
      "Матеріал": "Спінений поліетилен",
      "Водопоглинання": "0%",
      "Стрічка": "Еластична поліефірна, чорна, 25 мм, товщина 1,8–2 мм, щільність 22 г/м.п.",
      "Пружність": "25 паралельних силіконових гумок",
    },
    specificationsRu: {
      "Размер": "1800×550×10 мм",
      "Цвет": "Чёрный",
      "Материал": "Вспененный полиэтилен",
      "Водопоглощение": "0%",
      "Лента": "Эластичная полиэфирная, чёрная, 25 мм, толщина 1,8–2 мм, плотность 22 г/м.п.",
      "Пружинность": "25 параллельных силиконовых резинок",
    },
    images: ROLL_IMAGES_L0_TOURIST,
    inStock: true,
  },

  // 7 — Field folding mattress (folding-mats)
  {
    id: "field-mattress",
    slug: "field-mattress",
    ...CATEGORY_FOLDING,
    name: "Field Folding Mattress Army (2000×600×50 mm, Green Khaki, Waterproof)",
    nameUa: "Матрац польовий розкладний Army (2000×600×50 мм, Зелений хакі, водонепроникний)",
    nameRu: "Матрас полевой раскладной Army (2000×600×50 мм, Зелёный хаки, водонепроницаемый)",
    price: 0,
    description:
      "The field folding mattress is designed for stationary long-term use in field conditions — for sleeping in tents, on camping beds, or directly on the ground; it can also be used during field shooting or even as a floating device. Thanks to its waterproof properties it can be placed on any wet surface while keeping the body dry, and it dries quickly since moisture does not penetrate inside. The mattress has three main sections, one with two additional sections for forming a pillow; all sections have waterproof zippers so the filling can be replaced or the cover washed. It is equipped with carrying handles and a fixation system for quick rolling. The Monoisol HD filling gives it high density, thermal insulation and elasticity, allowing it to be used as flooring in sleeping tents.",
    descriptionUa:
      "Матрац польовий розкладний призначений для стаціонарного тривалого перебування в польових умовах — для відпочинку в наметах, на похідних ліжках або просто на землі; також може застосовуватися під час польових стрільб або навіть як плавучий засіб. Завдяки в��донепроникним властивостям матрац можна класти на будь-яку вологу поверхню, при цьому тіло залишається на сухій поверхні, а виріб швидко висихає, оскільки волога не проникає всередину. Матрац складається з трьох основних секцій, одна з яких має дві додаткові секції для формування подушки; усі секції оснащені водозахисними блискавками, що дозволяє замінити наповнювач або випрати чохол. Обладнаний пе��еносними ручками та системою кріплень для швидкого фіксування. Наповнювач Monoisol HD надає підвищену щільність, теплоізоляцію та пружність, завдяки чому матрац можна використовувати для облаштування підлоги в спальних наметах.",
    descriptionRu:
      "Полевой раскладной матрас предназначен для стационарного длительного пребывания в полевых условиях — для отдыха в палатках, на походных кроватях или прямо на земле; также может применяться во время полевых стрельб или даже в качестве плавсредства. Благодаря водонепроницаемым свойствам матрас можно класть на любую влажную поверхность, при этом тело остаётся на сухой поверхности, а изделие быстро сохнет, так как влага не проникает внутрь. Матрас состоит из трёх основных секций, одна из которых имеет две ��ополнительные секции для формирования подушки; все секции оснащены влагозащитными молниями, что позволяет заменить наполнитель или постирать чехол. Оборудован переносными ручками и системой креплений для быстрой фиксации. Наполнитель Monoisol HD придаёт повышенную плотность, теплоизоляцию и упругость, благодаря чему матрас можно использовать для обустройства пола в спальных палатках.",
    specifications: {
      "Size": "2000×600×50 mm",
      "Color": "Green khaki",
      "Filling": "Monoisol HD",
      "Sections": "3 (one with 2 additional sections for a pillow)",
      "Zippers": "Waterproof",
      "Waterproof": "Yes",
    },
    specificationsUa: {
      "Розмір": "2000×600×50 мм",
      "Колір": "Зелений хакі",
      "Наповнювач": "Monoisol HD",
      "Секції": "3 (одна з 2 додатковими для подушки)",
      "Блискавки": "Водозахисні",
      "Водонепроникність": "Так",
    },
    specificationsRu: {
      "Размер": "2000×600×50 мм",
      "Цвет": "Зелёный хаки",
      "Наполнитель": "Monoisol HD",
      "Секции": "3 (одна с 2 дополнительными для подушки)",
      "Молнии": "Влагозащитные",
      "Водонепроницаемость": "Да",
    },
    images: FIELD_FOLDING_MATTRESS_IMAGES,
    isNew: true,
    inStock: true,
  },

  // 8 — Field seat 2-section folding (field-seats)
  {
    id: "seat-2section",
    slug: "seat-2section",
    ...CATEGORY_SEATS,
    name: "Field Seat Army in Cover, 2-Section Folding (300×400×12 mm x2, Pixel, Multicam)",
    nameUa: "Сидіння польове Army в чохлі 2х розкладне (300×400×12 мм х2, Піксель, Мультикам)",
    nameRu: "Сиденье полевое Army в чехле 2-х секционное (300×400×12 мм х2, Пиксель, Мультикам)",
    price: 0,
    description:
      "Designed for professionals, this seat meets high quality standards and offers wide functionality. It consists of two sections which, when unfolded, form a comfortable small rectangular mat, isolating a much larger body area from cold and moisture. It is attached using straps and buttons to a tactical belt or any MOLLE-compatible belt; fastex buckles allow quick attachment and removal, and the height is adjustable. The set includes a universal strap with two loop tapes for quick fixation on any side. The cover is made of durable, wear-resistant fabric. Each section is 12 mm thick, so joined together the total thickness is 24 mm. The filling has enhanced density and thermal insulation and is completely non-absorbent.",
    descriptionUa:
      "Виріб призначений для професіоналів, відповідає високим стандартам якості та забезпечує широкий функціонал використання. Сидіння складається з двох секцій, які при розгортанні утворюють зручний невеликий килимок прямокутної ф��рми, що дозволяє ізолювати значно більшу площу тіла від холоду та вологи. Кріплення здійснюється за допомогою строп і кнопок на тактичний пояс або будь-який ремінь з систе��ою MOLLE; фастекси дозволяють швидко пристібати та знімати сидіння, висота кріплення регулюється. У комплекті є універсальний ремінь з двома стрічками-петельками для швидкої фіксації на будь-якій стороні. Чохол виготовлений з міцної тканини, стійкої до зносу. Кожна секція м��є товщину 12 мм, тому при з'єднанні двох секцій загальна товщина становить 24 мм. Наповнювач має підвищені характеристики щільності та теплоізоляції, а також повністю не вбирає вологу.",
    descriptionRu:
      "Изделие предназна��ено для профессионалов, соответствует высоким стандартам качества и обеспечивает широкий функционал использования. Сиденье состоит из двух секций, которые при разворачивании образуют удобный небольшой коврик прямоугольной формы, что позволяет изолировать значительно большую площадь тела от холода и влаги. Крепление осуществляется с помощью строп и кнопок на тактически�� пояс или любой ремень с системой MOLLE; фастексы позволяют быстро пристёгивать и снимать сиденье, высота крепления регулируетс��. В комплекте имеется универсальный ремень с двумя петельками для быстрой фиксации на любой стороне. Чехол изготовлен из прочной ткани, устойчивой к износу. Каждая секция имеет толщину 12 мм, поэтому при соединении двух секций общая толщина составляет 24 мм. Наполнитель обладает повышенными характеристиками плотности и теплоизоляции, а также полностью не впитывает влагу.",
    specifications: {
      "Size": "300×400×12 mm x2 (total 24 mm)",
      "Cover material": "100% Polyester",
      "Color": "Multicam, Pixel",
      "Strap": "Polypropylene, 25 mm",
      "Fastex": "30 mm",
      "Frame": "Polypropylene/polyamide, 25 mm",
      "Attachment": "MOLLE system",
    },
    specificationsUa: {
      "Розмір": "300×400×12 мм х2 (загалом 24 мм)",
      "Матеріал чохла": "100% поліестер",
      "Колір": "Мультикам, Піксель",
      "Стрічка": "Поліпропіленова, 25 мм",
      "Фастекс": "30 мм",
      "Рамка": "Поліпропілен/поліамід, 25 мм",
      "Кріплення": "Система MOLLE",
    },
    specificationsRu: {
      "Размер": "300×400×12 мм х2 (всего 24 мм)",
      "Материал чехла": "100% полиэстер",
      "Цвет": "Мультикам, Пиксель",
      "Лента": "Полипропиленовая, 25 мм",
      "Фастекс": "30 мм",
      "Рамка": "Полипропилен/полиамид, 25 мм",
      "Крепление": "Система MOLLE",
    },
    images: FIELD_SEAT_2X_IMAGES,
    isNew: true,
    inStock: true,
    variants: [VARIANT_COVER_PIXEL_MULTICAM],
  },

  // 9 — Field seat MOLLE attachment (field-seats)
  {
    id: "seat-molle",
    slug: "seat-molle",
    ...CATEGORY_SEATS,
    name: "Field Seat Army in Cover with MOLLE Attachment System (300×400×20 mm, Pixel, Multicam)",
    nameUa: "Сидіння польове Army в чохлі з кріпленням на систему MOLLE (300×400×20 мм, Піксель, Мультикам)",
    nameRu: "Сиденье полевое Army в чехле с креплением на систему MOLLE (300×400×20 мм, Пиксель, Мультикам)",
    price: 0,
    description:
      "Designed for professionals, this seat meets high quality standards and is actively used by police special units and military personnel. It has increased thickness and consists of one rectangular section, attached using adjustable loops and strong fastex buckles for quick attachment and removal, with easily adjustable height. The cover is made of durable, wear-resistant fabric and has a convenient flap for replacing the filling or washing. The Monoisol HD filling provides enhanced density and thermal insulation and is completely non-absorbent.",
    descriptionUa:
      "Виріб призначений для професіоналів, відповідає високим стандартам якості та забезпечує широкий функціонал. Таку модель сидіння активно використовують спецпідрозділи поліції та військові. Сидіння має збільшену товщину та складається з однієї секції прямокутної форми, кріпиться за допомогою регулюючих петельок та міцних застібок системи фастекс для швидкого пристібання та знімання, висота кріплення легко регулюється. Чохол виготовлений з міцної тканини, стійкої до зносу, та обладнаний зручним клапаном для заміни наповнювача або прання. Наповнювач Monoisol HD має підвищені характеристики щільності, теплоізоляції та повністю не вбирає вологу.",
    descriptionRu:
      "Изделие предназначено для профессионалов, соответствует высоким стандартам качества и обеспечивает широкий функционал. Такую модель сиденья используют спецподраздел��ния полиции и военные. Сиденье имеет увеличенную толщину и состоит из одной прямоугольной секции, крепится с помощью регулируемых петель и прочных застёжек системы фастекс для быстрого пристёгивания и сня��ия, высота крепления легко регулируется. Чехол изготовлен из прочной ткани, устойчивой к износу, и оснащён удобным клапаном для заме��ы наполн��теля или стирки. Наполнитель Monoisol HD обладает повышенными характеристиками плотности и теплоизоляции и полностью не впитывает влагу.",
    specifications: {
      "Size": "300×400×20 mm",
      "Filling": "Monoisol HD",
      "Cover material": "100% Polyester",
      "Color": "Multicam, Pixel",
      "Strap": "Polypropylene, 25 mm",
      "Fastex": "30 mm, dark green",
      "Attachment": "MOLLE system",
    },
    specificationsUa: {
      "Розмір": "300×400×20 мм",
      "Наповнювач": "Monoisol HD",
      "Матеріал чохла": "100% поліестер",
      "Колір": "Мультикам, Піксель",
      "Стрічка": "Поліпропіленова, 25 мм",
      "Фастекс": "30 мм, темно-зелений",
      "Кріплення": "Си��тема MOLLE",
    },
    specificationsRu: {
      "Размер": "300×400×20 мм",
      "Наполнитель": "Monoisol HD",
      "Материал чехла": "100% полиэстер",
      "Цвет": "Мультикам, Пиксель",
      "Лента": "Полипропиленовая, 25 мм",
      "Фастекс": "30 мм, тёмно-зелёный",
      "Крепление": "Система MOLLE",
    },
    images: FIELD_SEAT_MOLLE_IMAGES,
    inStock: true,
    variants: [VARIANT_COVER_PIXEL_MULTICAM],
  },

  // 10 — Field seat standard (field-seats)
  {
    id: "seat-standard",
    slug: "seat-standard",
    ...CATEGORY_SEATS,
    name: "Field Seat Army in Standard Cover (300×400×12 mm, Pixel, Multicam)",
    nameUa: "Сидіння польове Army в чохлі стандартне (300×400×12 мм, Піксель, Мультикам)",
    nameRu: "Сиденье полевое Army в чехле стандартное (300×400×12 мм, Пиксель, Мультикам)",
    price: 0,
    description:
      "The standard covered field seat has high thermal insulation properties and, thanks to the durable cover, will serve for many years. The cover fabric is available in three colors: Multicam, Pixel or dark green, and is equipped with a flap that allows replacing the filling or washing the cover. The product also has stronger elastic fixing straps and a reliable fastex buckle. If the filling wears out, you can order a new one or cut it yourself from 12 mm foam polyethylene.",
    descriptionUa:
      "Си��іння польове в чохлі стандартне має високі теплоізоляційні показники, а завдяки міцному чохлу прослужить вам не один рік. Тканина чохла може бути у трьох кольорах: Мультикам, Піксель або темно-з��лений, та обладнана клапаном, що дозволяє замінити наповнювач або випрати чохол. Д��датково виріб оснащений більш міцними еластичними стрічками-фіксаторами та надійною застібкою фастекс. У разі зносу наповнювача можна замовити новий або вирізати самостійно зі спіненого поліетилену товщиною 12 мм.",
    descriptionRu:
      "Полевое сиденье в чехле станда��тное обладает высокими теплоизоляционными показателями, а благодаря прочному чехлу прослужит вам не один год. Ткань чехла может быть трёх цветов: Мультикам, Пиксель или тёмно-зелёный, и оснащена клапаном, позволяющим заменить наполнитель или постирать чехол. Дополнительно изделие оснащено более прочными эластичными лентами-фиксаторами и надёжной застёжкой фастекс. В случае износа наполнителя можно заказать новый или вырезать самостоятельно из вспененного полиэтилена толщиной 12 мм.",
    specifications: {
      "Size": "300×400×12 mm",
      "Cover material": "100% Polyester",
      "Color": "Multicam, Pixel, dark green",
      "Strap": "Elastic polyamide, dark green, 25 mm",
      "Fastex": "30 mm, dark green",
      "Hook-and-loop tape": "25 mm, black",
    },
    specificationsUa: {
      "Розмір": "300×400×12 мм",
      "Матеріал чохла": "100% поліестер",
      "Колір": "Мультикам, Піксель, темно-зелен��й",
      "Стрічка": "Еластична поліамідна, темно-зелена, 25 мм",
      "Фастекс": "30 мм, темно-зелений",
      "Липка стрічка": "25 мм, чорна",
    },
    specificationsRu: {
      "Размер": "300×400×12 мм",
      "Материал чехла": "100% полиэстер",
      "Цвет": "Мультикам, Пиксель, тёмно-зелёный",
      "Лента": "Эластичная полиамидная, тёмно-зелёная, 25 мм",
      "Фастекс": "30 мм, тёмно-зелёный",
      "Липкая лента": "25 мм, чёрная",
    },
    images: SEAT_STANDARD_IMAGES,
    inStock: true,
    variants: [VARIANT_COVER_PIXEL_MULTICAM],
    variantImages: {
      pixel: SEAT_STD_PIXEL,
      multicam: SEAT_STD_MULTICAM,
    },
  },

  // 11 — Field seat standard+ (field-seats)
  {
    id: "seat-standard-plus",
    slug: "seat-standard-plus",
    ...CATEGORY_SEATS,
    name: "Field Seat Army in Standard+ Cover (300×400×12 mm, Pixel, Multicam)",
    nameUa: "Сидіння польове Army в чохлі стандартне+ (300×400×12 мм, Піксель, Мультикам)",
    nameRu: "Сиденье полевое Army в чехле стандартное+ (300×400×12 мм, Пиксель, Мультикам)",
    price: 0,
    description:
      "Unlike the standard covered field seat, this model has improved features that increase comfort during use. The seat has two additional attachment points to the belt, and the fixing straps have a special shape that allows more comfortable wrapping around the body. The cover fabric is available in three colors: Multicam, Pixel or dark green, and is equipped with a flap for replacing the filling or washing the cover.",
    descriptionUa:
      "Виріб, на відміну від стандартного сидіння польового в чохлі, має покращені властивості, які збільшують зручність при використанні. Сидіння має дві додаткові точки кріплення до ременя, а фіксуючі стрічки мають особливу форму, яка дозволяє більш зручно обгортати тулуб людини. Тканина чохла може бути у трьох кольорах: Мультикам, Піксель або темно-зелений, та обладнана клапаном для заміни наповнювача або прання чохла.",
    descriptionRu:
      "Изделие, в отличие от стандартного полевого сиденья в чехле, имеет улучшенные свойства, которые повышают удобство использования. Сиденье имеет две дополнительные точки ��репления к ремню, а фиксирующие ленты обладают особой формой, позволяющей более удобно обхватывать тело человека. Ткань чехла может быть трёх цветов: Мультикам, Пиксель или тёмно-зелёный, и оснащена клапаном для замены наполнителя или стирки чехла.",
    specifications: {
      "Size": "300×400×12 mm",
      "Cover material": "100% Polyester",
      "Color": "Multicam, Pixel, dark green",
      "Strap": "Elastic, dark green, 25 mm",
      "Fastex": "30 mm, dark green",
      "Frame": "Polypropylene/polyamide, 25 mm, dark green",
      "Attachment points": "2 additional",
    },
    specificationsUa: {
      "Розмір": "300×400×12 мм",
      "Матеріал чохла": "100% поліестер",
      "Колір": "Мультикам, Піксель, темно-зелений",
      "Стрічка": "Еластична, темно-зелена, 25 мм",
      "Фастекс": "30 мм, темно-зелений",
      "Рамка": "Поліпропілен/поліамід, 25 мм, темно-зелена",
      "Точки кріплення": "2 додаткові",
    },
    specificationsRu: {
      "Размер": "300×400×12 мм",
      "Материал чехла": "100% полиэстер",
      "Цвет": "Мультикам, Пиксель, тёмно-зелёный",
      "Лента": "Эластичная, тёмно-зелёная, 25 мм",
      "Фастекс": "30 мм, ��ёмно-зелёный",
      "Рамка": "Полипропилен/полиамид, 25 мм, тёмно-зелёная",
      "Точки крепления": "2 дополнительные",
    },
    images: SEAT_STANDARD_PLUS_IMAGES,
    inStock: true,
    variants: [VARIANT_COVER_PIXEL_MULTICAM],
    variantImages: {
      pixel: SEAT_STD_PLUS_PIXEL,
      multicam: SEAT_STD_PLUS_MULTICAM,
    },
  },

  // 12 — Insulated field seat (field-seats)
  {
    id: "seat-insulated",
    slug: "seat-insulated",
    ...CATEGORY_SEATS,
    name: "Field Insulated Seat Army (300×400×12 mm, Olive Green)",
    nameUa: "Сидіння польове ізоляційне Army (300×400×12 мм, Olive Green)",
    nameRu: "Сиденье полевое изоляционное Army (300×400×12 мм, Olive Green)",
    price: 0,
    description:
      "This product is an improved version of the standard field seat due to increased thickness, larger coverage area, higher density and a reinforced attachment system. The seat has protective lamination layers on both sides, which significantly enhances its performance. It is a great helper during long stays in field conditions on hiking trips or when performing professional tasks in the open air.",
    descriptionUa:
      "Даний виріб є покращеною моделлю стандартного польового сидіння завдяки збільшеній товщині, більшій площі покриття, вищій щільності та посиленій системі кріплення. Сидіння має з��хисні шари ламінації з двох сторін, що значно підвищує його експлуатаційні властивості. Такий виріб стане у пригоді при тривалому пе��ебуванні в польових умовах туристичного походу або при виконанні професійних завдань просто неба.",
    descriptionRu:
      "Данное изделие является улучшенной моделью стандартного полевого сиденья за счёт увеличенной толщ��ны, большей площади покрытия, повышенной плотности и усиленной системы крепления. Сиденье имеет защитные слои ламинации с двух сторон, что значительно повышает его эксплуатационные свойства. Т��кое изделие станет отличным помощником при длительном пребывании в полевых условиях туристического похода или при выполнении профессиональных задач под открытым небом.",
    specifications: {
      "Size": "300×400×12 mm",
      "Color": "Olive Green",
      "Surface": "Laminated on both sides",
      "Strap": "Elastic polyamide, dark green, 25 mm, thickness 1.8–2 mm, density 22 g/m",
      "Elasticity": "25 parallel silicone bands",
      "Fastex": "20–30 mm, dark green",
    },
    specificationsUa: {
      "Розмір": "300×400×12 мм",
      "Колір": "Olive Green",
      "Поверхня": "Ламінована з двох сторін",
      "Стрічка": "Еластична поліамідна, темно-зелена, 25 мм, товщина 1,8–2 мм, щільність 22 г/м.п.",
      "Пружність": "25 паралельних силіконових гумок",
      "Фастекс": "20–30 мм, темно-зелений",
    },
    specificationsRu: {
      "Размер": "300×400×12 мм",
      "Цвет": "Olive Green",
      "Поверхность": "Ламинированная с двух сторон",
      "Лента": "Эластичная полиамидная, тёмно-зелёная, 25 мм, толщина 1,8–2 мм, плотность 22 г/м.п.",
      "Пружинность": "25 параллельных силиконовых резинок",
      "Фастекс": "20–30 мм, тёмно-зелёный",
    },
    images: SEAT_INSULATED_IMAGES,
    inStock: true,
  },

  // 13 — Insulated field seat L1 (field-seats)
  {
    id: "seat-insulated-l1",
    slug: "seat-insulated-l1",
    ...CATEGORY_SEATS,
    name: "Field Insulated Seat Army L1 (350×270×10 mm, Black)",
    nameUa: "Сидіння польове ізоляційне Army L1 (350×270×10 мм, чорне)",
    nameRu: "Сиденье полевое изоляционное Army L1 (350×270×10 мм, чёрное)",
    price: 0,
    description:
      "The seat is made of foam polyethylene, additionally laminated with a protective layer on the outer side. The material has a high level of thermal insulation and is completely waterproof, providing reliable protection from contact with cold or wet surfaces. It is equipped with a convenient fastex attachment system to the body; the elastic attachment straps allow secure fixation on people of different builds. Thanks to its very low weight, it can be carried over long distances. The seat is designed for use on short hiking trips, outdoor recreation, etc.",
    descriptionUa:
      "Сидіння виготовлено зі спіненого поліетилену та додатково ламіноване захисним шаром з зовнішньої сторони. Матеріал сидіння має високий рівень теплоізоляційних властивостей та є повністю вологонепроникним, завдяки чому створюється надійний захист від контакту з холодною або вологою поверхнею. Виріб оснащений зручною системою кріплення фастек�� до тулуба людини; стрічки кріплення виготовлені з еластичного матеріалу, що дозволяє міцно фіксувати сидіння на людях різної статури. Завдяки дуже малій вазі сидіння зручно носити з собою на великі відстані. Сидіння призначене для використання в нетривалих туристичних походах, відпочинку на природі тощо.",
    descriptionRu:
      "Сиденье изготовлено из вспененного полиэтилена и дополнительно ламинировано защитным слоем с внешней стороны. Материал сиденья обладает высоким уровнем теплоизоляционных свойств и полностью влагонепроницаем, благодаря чему создаётся надёжная защита от контакта с холодной или влажной поверхностью. Изделие оснащено удобной системой крепления фастекс к телу человека; крепёжные ленты изготовлены из эластичного материала, что позволяет надёжно фиксировать сиденье на людях разной комплекции. Благодаря очень малому весу сиденье удобно носить с собой на большие расст��яния. Сиденье предназначено для использования в непродолжительных туристических походах, отдыхе на природе �� т.д.",
    specifications: {
      "Size": "350×270×10 mm",
      "Color": "Black",
      "Material": "Foam polyethylene, externally laminated",
      "Strap": "Elastic polyester, black, 25 mm, thickness 1.8–2 mm, density 22 g/m",
      "Elasticity": "25 parallel silicone bands",
      "Fastex": "20–30 mm, black",
    },
    specificationsUa: {
      "Розмір": "350×270×10 мм",
      "Колір": "Чорний",
      "Матеріал": "Спінений поліетилен, ламінований зовні",
      "Стрічка": "Еластична поліефірна, чорна, 25 мм, товщина 1,8–2 мм, щільність 22 г/м.п.",
      "Пружність": "25 паралельних силіконових гумок",
      "Фастекс": "20–30 мм, чорний",
    },
    specificationsRu: {
      "Размер": "350×270×10 мм",
      "Цвет": "Чёрный",
      "Материал": "Вспененный полиэтилен, ламинированный снаружи",
      "Лента": "Эластичная полиэфирная, чёрная, 25 мм, толщина 1,8–2 мм, плотность 22 г/м.п.",
      "Пружинность": "25 параллельных силиконовых резинок",
      "Фастекс": "20–30 ��м, чёрный",
    },
    images: SEAT_INSULATED_L1_IMAGES,
    inStock: true,
  },

  // 14 — Insulated field seat L2 (field-seats)
  {
    id: "seat-insulated-l2",
    slug: "seat-insulated-l2",
    ...CATEGORY_SEATS,
    name: "Field Insulated Seat L2 Army (260×340×20 mm, Olive Green)",
    nameUa: "Сидіння польове ізоляційне L2 Army (260×340×20 мм, Olive Green)",
    nameRu: "Сиденье полевое изоляционное L2 Army (260×340×20 мм, Olive Green)",
    price: 0,
    description:
      "This product is an improved version of the standard field seat due to increased thickness, a more ergonomic shape and a reinforced attachment system. The seat has enhanced protective lamination layers on both sides. The attachment uses a 30 mm wide polyamide elastic strap, which increases elasticity and adherence to the body. The corners are rounded to prevent snagging, and the increased thickness of 20–25 mm reliably protects the body from uneven and hard surfaces. A great helper during long stays in field conditions on hiking trips or when performing professional tasks outdoors.",
    descriptionUa:
      "Виріб є покращеною моделлю стандартного польового сидіння завдяки збільшеній товщині, більш зручній формі та посиленій системі кріплення. Сидіння має збільшені захисні шари ламінації з двох сторін. У кріпленні використовується поліамідна еластична стрічка шириною 30 мм, завдяки чому збільшується пружність та сила прилягання виробу до тулуба людини. Кути виробу зроблені більш округлими, щоб не чіплятися за інші предмети, а збільшена товщина до 20–25 мм надійно захищає тіло від будь-якої нерівної та жорсткої поверхні. Такий виріб стане у пригоді при тривалому перебуванні в польових умовах туристичного походу або при виконанні професійних завдань просто неба.",
    descriptionRu:
      "Изделие является улучшенной моделью стандартного полевого сиденья за счёт увеличенной толщины, более удобной формы и усиленной системы крепления. Сиденье имеет увеличенные защитные слои ламинации с двух сторон. В креплении используется полиамидная эластичная лента шириной 30 мм, благодаря чему увеличивается упругость и сила прилегания изделия к телу человека. Углы изделия сделаны более округлыми, чтобы не цеплялись за другие предметы, а увеличенная толщина до 20–25 мм надёжно защищает тело от любой неровной и жёсткой поверхности. Такое изделие станет отличным помощником при длительном пребывании в полевых условиях туристического похода или при выполнении профессиональных задач под открытым небом.",
    specifications: {
      "Size": "260×340×20 mm (up to 25 mm)",
      "Color": "Olive Green",
      "Surface": "Enhanced lamination on both sides",
      "Strap": "Elastic polyamide, dark green, 30 mm, thickness 1.9 mm, density 38 g/m",
      "Elasticity": "24 parallel silicone bands",
      "Fastex": "30 mm, dark green",
    },
    specificationsUa: {
      "Розмір": "260×340×20 мм (до 25 мм)",
      "Колір": "Olive Green",
      "Поверхня": "Збільшена ламінація з двох сторін",
      "Стрічка": "Еластична поліамідна, темно-зелена, 30 мм, товщина 1,9 мм, щільність 38 г/м.п.",
      "Пружність": "24 паралельні силіконові гумки",
      "Фастекс": "30 мм, темно-зелений",
    },
    specificationsRu: {
      "Размер": "260×340×20 мм (до 25 мм)",
      "Цвет": "Olive Green",
      "Поверхность": "Увеличенная ламинация с двух сторон",
      "Лента": "Эластичная полиамидная, тёмно-зелёная, 30 мм, толщина 1,9 мм, плотность 38 г/м.п.",
      "Пружинность": "24 параллельные силиконовые резинки",
      "Фастекс": "30 мм, тёмно-зелёный",
    },
    images: SEAT_INSULATED_L2_IMAGES,
    inStock: true,
  },

  // Sleeping bags Army (sleeping-bags) — 6 temperature-rated models.
  ...SLEEPING_BAGS,
]
