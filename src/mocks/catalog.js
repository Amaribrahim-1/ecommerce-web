// The demo products, in the shape the admin API accepts. Used twice: by the
// demo API (src/mocks/db.js) and by scripts/seed-demo.js, which sends them to
// the real one. Plain data, so Node can read it without Vite.
//
// The photos are DummyJSON's, a public catalog made for demos.
const photos = (folder, count) =>
  Array.from({ length: count }, (_, index) =>
    encodeURI(`https://cdn.dummyjson.com/product-images/${folder}/${index + 1}.webp`),
  );

const SHIRT_SIZES = ['s', 'm', 'l', 'xl', 'xxl'];
const DRESS_SIZES = ['xs', 's', 'm', 'l', 'xl'];
const MEN_SHOE_SIZES = ['41', '42', '43', '44', '45'];
const WOMEN_SHOE_SIZES = ['36', '37', '38', '39', '40'];

// One variant per color and size. `price` is in pounds; `sizePrices` replaces it
// for some sizes. `soldOut` and `notMade` list "color/size" pairs.
function variantsOf({ code, colors, sizes, price, sizePrices = {}, soldOut = [], notMade = [] }) {
  const variants = [];
  for (const color of colors) {
    for (const size of sizes ?? [undefined]) {
      const pair = size ? `${color}/${size}` : color;
      if (notMade.includes(pair)) continue;
      const sku = ['DKN', code, color, size].filter(Boolean).join('-');
      variants.push({
        sku: sku.replace(/[^a-z0-9]+/gi, '-').toUpperCase(),
        color,
        ...(size && { size }),
        price: (sizePrices[size] ?? price) * 100,
        // Between 2 and 14, always the same for the same variant.
        stock: soldOut.includes(pair) ? 0 : 2 + ((variants.length * 5 + price) % 13),
      });
    }
  }
  return variants;
}

export const DEMO_CATEGORIES = [
  { name: "Men's shirts", description: 'Flannel, cotton and prints, from S to XXL.' },
  { name: 'Dresses', description: 'Short, midi and full length.' },
  { name: 'Sneakers', description: 'For the street and for the field.' },
  { name: 'Heels', description: 'Pumps and sandals for an evening out.' },
  { name: 'Bags', description: 'Handbags, and a backpack for the week.' },
  { name: 'Sunglasses', description: 'Shade for eleven months of the year.' },
];

const byCategory = {
  "Men's shirts": [
    {
      title: 'Buffalo check flannel shirt',
      description:
        'A warm brushed flannel that works buttoned up, or open over a T-shirt. Straight cut, so it is easy to layer.',
      images: [
        ...photos('mens-shirts/man-plaid-shirt', 4),
        ...photos('mens-shirts/men-check-shirt', 2),
      ],
      attributes: [
        ['Material', 'Brushed cotton'],
        ['Fit', 'Regular'],
        ['Care', 'Machine wash at 30°'],
      ],
      code: 'FLN',
      colors: ['red', 'green'],
      sizes: SHIRT_SIZES,
      price: 690,
      sizePrices: { xxl: 740 },
      soldOut: ['red/m', 'green/s'],
      notMade: ['green/xxl'],
    },
    {
      title: 'Small check cotton shirt',
      description: 'A light everyday shirt in a small blue check. Neat enough for the office.',
      images: photos('mens-shirts/blue-&-black-check-shirt', 4),
      attributes: [
        ['Material', 'Cotton'],
        ['Fit', 'Slim'],
      ],
      code: 'CHK',
      colors: ['blue'],
      sizes: SHIRT_SIZES,
      price: 620,
      soldOut: ['blue/xxl'],
    },
    {
      title: 'Hibiscus short-sleeve shirt',
      description:
        'White flowers on deep blue, for the north coast and every plan that sounds like it.',
      images: photos('mens-shirts/man-short-sleeve-shirt', 4),
      attributes: [
        ['Material', 'Viscose'],
        ['Fit', 'Relaxed'],
      ],
      code: 'HIB',
      colors: ['blue'],
      sizes: SHIRT_SIZES,
      price: 540,
    },
    {
      title: 'Racing print T-shirt',
      description: 'A white cotton T-shirt with a bold black print around the hem.',
      images: photos('mens-shirts/gigabyte-aorus-men-tshirt', 4),
      attributes: [
        ['Material', 'Cotton'],
        ['Neck', 'Crew'],
      ],
      code: 'RAC',
      colors: ['white'],
      sizes: SHIRT_SIZES,
      price: 320,
    },
  ],
  Dresses: [
    {
      title: 'Strapless satin maxi dress',
      description:
        'A fitted top and a long skirt with soft pleats. Comes in red for the photos and in black for everything else.',
      images: [
        ...photos('womens-dresses/corset-leather-with-skirt', 3),
        ...photos('womens-dresses/corset-with-black-skirt', 3),
      ],
      attributes: [
        ['Material', 'Satin'],
        ['Length', 'Full length'],
        ['Lining', 'Yes'],
      ],
      code: 'SAT',
      colors: ['red', 'black'],
      sizes: DRESS_SIZES,
      price: 1850,
      soldOut: ['red/xs', 'red/m', 'black/xl'],
      notMade: ['red/xl'],
    },
    {
      title: 'Watercolor dot dress',
      description: 'Blue painted dots on white, with small sleeves and a skirt that moves.',
      images: photos('tops/blue-frock', 4),
      attributes: [
        ['Material', 'Cotton'],
        ['Length', 'Knee length'],
      ],
      code: 'DOT',
      colors: ['blue'],
      sizes: DRESS_SIZES,
      price: 890,
    },
    {
      title: 'Leaf print maxi dress',
      description: 'A loose off-the-shoulder dress in a black and white leaf print.',
      images: photos('tops/girl-summer-dress', 4),
      attributes: [
        ['Material', 'Viscose'],
        ['Length', 'Full length'],
      ],
      code: 'LEF',
      colors: ['black'],
      sizes: DRESS_SIZES,
      price: 980,
      soldOut: ['black/s'],
    },
    {
      title: 'Linen column dress',
      description: 'Sleeveless, straight and cool in August. Add a belt, or do not.',
      images: photos('tops/gray-dress', 4),
      attributes: [
        ['Material', 'Linen blend'],
        ['Length', 'Full length'],
      ],
      code: 'LIN',
      colors: ['beige'],
      sizes: DRESS_SIZES,
      price: 1150,
    },
    {
      title: 'Tiered party dress',
      description: 'Two short tiers and a tie at the waist, in a soft green.',
      images: photos('tops/short-frock', 4),
      attributes: [
        ['Material', 'Crepe'],
        ['Length', 'Above the knee'],
      ],
      code: 'TIR',
      colors: ['teal'],
      sizes: DRESS_SIZES,
      price: 1050,
      soldOut: ['teal/xs', 'teal/s', 'teal/m', 'teal/l', 'teal/xl'],
    },
    {
      title: 'Tartan bow dress',
      description: 'Black and white tartan with a wide satin bow and a full skirt.',
      images: photos('tops/tartan-dress', 4),
      attributes: [
        ['Material', 'Wool blend'],
        ['Length', 'Knee length'],
      ],
      code: 'TAR',
      colors: ['black'],
      sizes: DRESS_SIZES,
      price: 1290,
    },
    {
      title: 'Midnight floral gown',
      description: 'Small flowers on black, with bare shoulders and a long skirt.',
      images: photos("womens-dresses/black-women's-gown", 4),
      attributes: [
        ['Material', 'Chiffon'],
        ['Length', 'Full length'],
        ['Lining', 'Yes'],
      ],
      code: 'MID',
      colors: ['black'],
      sizes: DRESS_SIZES,
      price: 2250,
      sizePrices: { xl: 2400 },
    },
    {
      title: 'Pin dot midi dress',
      description: 'Tiny red dots on white and a flared skirt. Has pockets.',
      images: photos('womens-dresses/dress-pea', 4),
      attributes: [
        ['Material', 'Cotton'],
        ['Length', 'Midi'],
        ['Pockets', 'Two'],
      ],
      code: 'PIN',
      colors: ['white'],
      sizes: DRESS_SIZES,
      price: 1100,
    },
    {
      title: 'Color block long-sleeve dress',
      description: 'Burgundy at the front, black at the back, and two sleeves that do not match.',
      images: photos('womens-dresses/marni-red-&-black-suit', 4),
      attributes: [
        ['Material', 'Jersey'],
        ['Length', 'Full length'],
      ],
      code: 'CLB',
      colors: ['burgundy'],
      sizes: DRESS_SIZES,
      price: 1480,
      soldOut: ['burgundy/m'],
    },
  ],
  Sneakers: [
    {
      title: 'High-top leather sneakers',
      description: 'Red, white and black leather with a padded ankle. They run true to size.',
      images: photos('mens-shoes/nike-air-jordan-1-red-and-black', 4),
      attributes: [
        ['Upper', 'Leather'],
        ['Sole', 'Rubber'],
      ],
      code: 'HTP',
      colors: ['red'],
      sizes: MEN_SHOE_SIZES,
      price: 3400,
      soldOut: ['red/41', 'red/45'],
    },
    {
      title: 'Retro runner sneakers',
      description: 'A light running shoe in yellow, blue and red, with a soft sole.',
      images: photos('mens-shoes/puma-future-rider-trainers', 4),
      attributes: [
        ['Upper', 'Nylon and suede'],
        ['Sole', 'Rubber'],
      ],
      code: 'RUN',
      colors: ['yellow'],
      sizes: MEN_SHOE_SIZES,
      price: 2150,
    },
    {
      title: 'Arrow court sneakers',
      description: 'Off-white leather with a red arrow on the side.',
      images: photos('mens-shoes/sports-sneakers-off-white-&-red', 4),
      attributes: [
        ['Upper', 'Leather'],
        ['Sole', 'Rubber'],
      ],
      code: 'ARW',
      colors: ['white'],
      sizes: MEN_SHOE_SIZES,
      price: 2690,
      soldOut: ['white/43'],
    },
    {
      title: 'Field cleats',
      description: 'White and green, with molded studs that hold on grass.',
      images: photos('mens-shoes/nike-baseball-cleats', 4),
      attributes: [
        ['Upper', 'Synthetic leather'],
        ['Sole', 'Molded studs'],
      ],
      code: 'FLD',
      colors: ['green'],
      sizes: MEN_SHOE_SIZES,
      price: 2380,
    },
  ],
  Heels: [
    {
      title: 'Pointed stiletto pumps',
      description: 'A pointed toe and an 11 cm heel, in black or in mirror gold.',
      images: [
        ...photos('womens-shoes/pampi-shoes', 3),
        ...photos('womens-shoes/golden-shoes-woman', 3),
      ],
      attributes: [
        ['Upper', 'Leather'],
        ['Heel', '11 cm'],
      ],
      code: 'STL',
      colors: ['black', 'gold'],
      sizes: WOMEN_SHOE_SIZES,
      price: 1750,
      soldOut: ['gold/38', 'black/36'],
      notMade: ['gold/40'],
    },
    {
      title: 'Everyday leather pumps',
      description: 'Black leather outside, soft brown leather inside, and a heel you can walk on.',
      images: photos('womens-shoes/black-&-brown-slipper', 4),
      attributes: [
        ['Upper', 'Leather'],
        ['Heel', '8 cm'],
      ],
      code: 'EVP',
      colors: ['black'],
      sizes: WOMEN_SHOE_SIZES,
      price: 1420,
    },
    {
      title: 'Strappy heeled sandals',
      description: 'Two wide straps and an open toe.',
      images: photos('womens-shoes/calvin-klein-heel-shoes', 4),
      attributes: [
        ['Upper', 'Leather'],
        ['Heel', '10 cm'],
      ],
      code: 'STR',
      colors: ['black'],
      sizes: WOMEN_SHOE_SIZES,
      price: 1580,
    },
    {
      title: 'Coral heels',
      description: 'Glossy coral, for the outfit that needs one loud thing.',
      images: photos('womens-shoes/red-shoes', 4),
      attributes: [
        ['Upper', 'Patent leather'],
        ['Heel', '9 cm'],
      ],
      code: 'COR',
      colors: ['coral'],
      sizes: WOMEN_SHOE_SIZES,
      price: 1360,
      soldOut: ['coral/39', 'coral/40'],
    },
  ],
  Bags: [
    {
      title: 'Structured leather handbag',
      description: 'Stands on its own, closes with a zip and fits a small laptop.',
      images: [
        ...photos("womens-bags/blue-women's-handbag", 3),
        ...photos('womens-bags/prada-women-bag', 3),
      ],
      attributes: [
        ['Material', 'Leather'],
        ['Size', '32 x 24 x 14 cm'],
        ['Closure', 'Zip'],
      ],
      code: 'STB',
      colors: ['navy', 'sky blue'],
      price: 2900,
    },
    {
      title: 'Soft leather shoulder bag',
      description: 'Tan leather that gets better with age. One large room and a zip pocket.',
      images: photos("womens-bags/heshe-women's-leather-bag", 3),
      attributes: [
        ['Material', 'Leather'],
        ['Size', '36 x 28 x 15 cm'],
      ],
      code: 'SFT',
      colors: ['tan'],
      price: 2450,
    },
    {
      title: 'Drawstring backpack',
      description: 'A light grey city backpack with a flap, a drawstring and padded straps.',
      images: photos('womens-bags/white-faux-leather-backpack', 3),
      attributes: [
        ['Material', 'Faux leather'],
        ['Size', '28 x 34 x 14 cm'],
      ],
      code: 'BPK',
      colors: ['grey'],
      price: 1290,
    },
    {
      title: 'Belted top-handle bag',
      description: 'Black, with a belt across the front and two short handles.',
      images: photos('womens-bags/women-handbag-black', 3),
      attributes: [
        ['Material', 'Leather'],
        ['Size', '30 x 25 x 16 cm'],
      ],
      code: 'BLT',
      colors: ['black'],
      price: 2680,
      soldOut: ['black'],
    },
  ],
  Sunglasses: [
    {
      title: 'Half-frame sunglasses',
      description: 'A dark upper frame with a thin gold rim below.',
      images: photos('sunglasses/black-sun-glasses', 3),
      attributes: [
        ['Lens', 'Green, UV400'],
        ['Frame', 'Acetate and metal'],
      ],
      code: 'HLF',
      colors: ['black'],
      price: 850,
    },
    {
      title: 'Blue lens aviators',
      description: 'The classic shape, with lenses that fade from dark blue to clear.',
      images: photos('sunglasses/classic-sun-glasses', 3),
      attributes: [
        ['Lens', 'Blue gradient, UV400'],
        ['Frame', 'Metal'],
      ],
      code: 'AVB',
      colors: ['blue'],
      price: 790,
    },
    {
      title: 'Green lens aviators',
      description: 'A thin black frame, a double bridge and green lenses.',
      images: photos('sunglasses/green-and-black-glasses', 3),
      attributes: [
        ['Lens', 'Green, UV400'],
        ['Frame', 'Metal'],
      ],
      code: 'AVG',
      colors: ['green'],
      price: 790,
    },
    {
      title: 'Pixel party glasses',
      description: 'Drawn in eight bits. Not for driving.',
      images: photos('sunglasses/party-glasses', 3),
      attributes: [['Frame', 'Plastic']],
      code: 'PIX',
      colors: ['red'],
      price: 180,
    },
    {
      title: 'Clear shield glasses',
      description: 'One wide clear lens in a frame you can hardly see.',
      images: photos('sunglasses/sunglasses', 3),
      attributes: [
        ['Lens', 'Clear, UV400'],
        ['Frame', 'Acetate'],
      ],
      code: 'SHD',
      colors: ['clear'],
      price: 640,
    },
  ],
};

// One of each category, then the next of each, and so on: the store lists the
// newest first, and nine dresses in a row would hide everything else.
const rounds = Math.max(...Object.values(byCategory).map((products) => products.length));
export const DEMO_PRODUCTS = Array.from({ length: rounds }, (_, round) =>
  Object.entries(byCategory).flatMap(([category, products]) =>
    products[round] ? [{ category, ...products[round] }] : [],
  ),
)
  .flat()
  .reverse()
  .map(({ category, title, description, images, attributes, ...options }) => ({
    category,
    title,
    description,
    images,
    attributes: attributes.map(([name, value]) => ({ name, value })),
    variants: variantsOf(options),
  }));
