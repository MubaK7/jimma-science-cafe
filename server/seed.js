import crypto from 'node:crypto';

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export const SAMPLE_CATEGORIES = [
  { id: 'hot-drinks', name: 'Hot Drinks', sort_order: 1 },
  { id: 'cold-drinks', name: 'Cold Drinks', sort_order: 2 },
  { id: 'breakfast', name: 'Breakfast', sort_order: 3 },
  { id: 'main-dishes', name: 'Main Dishes', sort_order: 4 },
  { id: 'snacks-sweets', name: 'Snacks & Sweets', sort_order: 5 },
];

export const SAMPLE_MENU_ITEMS = [
  {
    id: 'jimma-buna',
    category_id: 'hot-drinks',
    name: 'Jimma Buna (Traditional Coffee)',
    description: 'Sample item: Freshly roasted local Arabica brewed and served hot in a traditional cup.',
    price_etb: 45,
    image_url: '/images/menu/jimma-buna.jpg',
    is_available: true,
    sort_order: 1,
    options: [
      {
        id: 'buna-size',
        label: 'Cup size',
        type: 'single',
        required: true,
        choices: [
          { id: 'single', label: 'Single cup', extra_price_etb: 0 },
          { id: 'double', label: 'Double cup', extra_price_etb: 20 },
        ],
      },
      {
        id: 'buna-sugar',
        label: 'Sugar preference',
        type: 'single',
        required: false,
        choices: [
          { id: 'no-sugar', label: 'No sugar', extra_price_etb: 0 },
          { id: 'light-sugar', label: 'Light sugar', extra_price_etb: 0 },
          { id: 'regular-sugar', label: 'Regular sugar', extra_price_etb: 0 },
        ],
      },
    ],
  },
  {
    id: 'macchiato',
    category_id: 'hot-drinks',
    name: 'Macchiato',
    description: 'Sample item: Rich espresso topped with a velvety spoon of steamed milk foam.',
    price_etb: 65,
    image_url: '/images/menu/macchiato.svg',
    is_available: true,
    sort_order: 2,
    options: [
      {
        id: 'macchiato-size',
        label: 'Size',
        type: 'single',
        required: true,
        choices: [
          { id: 'single', label: 'Single', extra_price_etb: 0 },
          { id: 'double', label: 'Double', extra_price_etb: 25 },
        ],
      },
      {
        id: 'macchiato-milk',
        label: 'Milk option',
        type: 'single',
        required: true,
        choices: [
          { id: 'dairy', label: 'Fresh dairy milk', extra_price_etb: 0 },
          { id: 'fasting', label: 'Fasting (soy / oat)', extra_price_etb: 15 },
        ],
      },
    ],
  },
  {
    id: 'spiced-tea',
    category_id: 'hot-drinks',
    name: 'Spiced Ethiopian Tea (Shai)',
    description: 'Sample item: Fragrant black tea brewed with cinnamon, cardamom, and warm cloves.',
    price_etb: 40,
    image_url: '/images/menu/spiced-tea.svg',
    is_available: true,
    sort_order: 3,
    options: [
      {
        id: 'shai-addon',
        label: 'Infusion',
        type: 'single',
        required: false,
        choices: [
          { id: 'classic', label: 'Classic spice blend', extra_price_etb: 0 },
          { id: 'ginger', label: 'With fresh ginger', extra_price_etb: 10 },
          { id: 'honey', label: 'With highland honey', extra_price_etb: 20 },
        ],
      },
    ],
  },
  {
    id: 'cafe-latte',
    category_id: 'hot-drinks',
    name: 'Cafe Latte',
    description: 'Sample item: Smooth espresso balanced with silky steamed milk in a tall glass.',
    price_etb: 85,
    image_url: '/images/menu/cafe-latte.svg',
    is_available: true,
    sort_order: 4,
    options: [
      {
        id: 'latte-milk',
        label: 'Milk option',
        type: 'single',
        required: true,
        choices: [
          { id: 'dairy', label: 'Regular milk', extra_price_etb: 0 },
          { id: 'fasting', label: 'Fasting milk', extra_price_etb: 15 },
        ],
      },
      {
        id: 'latte-extras',
        label: 'Extras',
        type: 'multiple',
        required: false,
        choices: [
          { id: 'extra-shot', label: 'Extra espresso shot', extra_price_etb: 25 },
          { id: 'cinnamon', label: 'Dusting of cinnamon', extra_price_etb: 0 },
        ],
      },
    ],
  },
  {
    id: 'iced-buna-latte',
    category_id: 'cold-drinks',
    name: 'Iced Buna Latte',
    description: 'Sample item: Chilled Jimma espresso poured over ice with cold milk.',
    price_etb: 95,
    image_url: '/images/menu/iced-buna-latte.svg',
    is_available: true,
    sort_order: 1,
    options: [
      {
        id: 'iced-sweet',
        label: 'Sweetness',
        type: 'single',
        required: true,
        choices: [
          { id: 'unsweetened', label: 'Unsweetened', extra_price_etb: 0 },
          { id: 'light', label: 'Lightly sweetened', extra_price_etb: 0 },
          { id: 'sweet', label: 'Sweet', extra_price_etb: 0 },
        ],
      },
    ],
  },
  {
    id: 'avocado-mango-spris',
    category_id: 'cold-drinks',
    name: 'Avocado & Mango Spris',
    description: 'Sample item: Fresh layered seasonal avocado and mango juice served chilled with lime.',
    price_etb: 120,
    image_url: '/images/menu/avocado-mango-spris.svg',
    is_available: true,
    sort_order: 2,
    options: [
      {
        id: 'spris-extras',
        label: 'Toppings',
        type: 'multiple',
        required: false,
        choices: [
          { id: 'honey-drizzle', label: 'Highland honey drizzle', extra_price_etb: 20 },
          { id: 'flax', label: 'Toasted flaxseed sprinkle', extra_price_etb: 15 },
        ],
      },
    ],
  },
  {
    id: 'mint-lemonade',
    category_id: 'cold-drinks',
    name: 'Fresh Mint Lemonade',
    description: 'Sample item: Crushed garden mint, fresh lemon juice, and chilled sparkling water.',
    price_etb: 75,
    image_url: '/images/menu/mint-lemonade.svg',
    is_available: true,
    sort_order: 3,
    options: [],
  },
  {
    id: 'chechebsa',
    category_id: 'breakfast',
    name: 'Chechebsa (Kitta Firfir)',
    description: 'Sample item: Warm shredded flatbread tossed in spiced berbere butter.',
    price_etb: 180,
    image_url: '/images/menu/chechebsa.svg',
    is_available: true,
    sort_order: 1,
    options: [
      {
        id: 'chechebsa-spice',
        label: 'Spice level',
        type: 'single',
        required: true,
        choices: [
          { id: 'mild', label: 'Mild', extra_price_etb: 0 },
          { id: 'classic', label: 'Classic spiced', extra_price_etb: 0 },
        ],
      },
      {
        id: 'chechebsa-extras',
        label: 'Add-ons',
        type: 'multiple',
        required: false,
        choices: [
          { id: 'honey', label: 'Golden honey drizzle', extra_price_etb: 30 },
          { id: 'yogurt', label: 'Side of yogurt', extra_price_etb: 25 },
        ],
      },
    ],
  },
  {
    id: 'ful-medames',
    category_id: 'breakfast',
    name: 'Ful Medames',
    description: 'Sample item: Slow-simmered fava beans with tomato, red onion, green chili, and fresh bread.',
    price_etb: 165,
    image_url: '/images/menu/ful-medames.svg',
    is_available: true,
    sort_order: 2,
    options: [
      {
        id: 'ful-spice',
        label: 'Chili level',
        type: 'single',
        required: true,
        choices: [
          { id: 'mild', label: 'Mild', extra_price_etb: 0 },
          { id: 'medium', label: 'Medium', extra_price_etb: 0 },
          { id: 'hot', label: 'Extra green chili', extra_price_etb: 0 },
        ],
      },
      {
        id: 'ful-extras',
        label: 'Extras',
        type: 'multiple',
        required: false,
        choices: [
          { id: 'boiled-egg', label: 'Add boiled egg', extra_price_etb: 30 },
          { id: 'extra-bread', label: 'Extra warm bread', extra_price_etb: 20 },
        ],
      },
    ],
  },
  {
    id: 'scrambled-eggs-toast',
    category_id: 'breakfast',
    name: 'Herb Scrambled Eggs & Toast',
    description: 'Sample item: Three fluffy farm eggs scrambled with herbs alongside warm toasted bread.',
    price_etb: 150,
    image_url: '/images/menu/scrambled-eggs.svg',
    is_available: true,
    sort_order: 3,
    options: [],
  },
  {
    id: 'shiro-tegamino',
    category_id: 'main-dishes',
    name: 'Shiro Tegamino',
    description: 'Sample item: Roasted chickpea stew simmering in a clay pot, served with fresh injera.',
    price_etb: 210,
    image_url: '/images/menu/shiro-tegamino.svg',
    is_available: true,
    sort_order: 1,
    options: [
      {
        id: 'shiro-style',
        label: 'Preparation',
        type: 'single',
        required: true,
        choices: [
          { id: 'fasting', label: 'Fasting (oil)', extra_price_etb: 0 },
          { id: 'kibbeh', label: 'With spiced butter', extra_price_etb: 25 },
        ],
      },
    ],
  },
  {
    id: 'tibs-plate',
    category_id: 'main-dishes',
    name: 'Beef Tibs Plate',
    description: 'Sample item: Sautéed tender beef cubes with rosemary, onion, garlic, and green pepper.',
    price_etb: 320,
    image_url: '/images/menu/tibs-plate.svg',
    is_available: true,
    sort_order: 2,
    options: [
      {
        id: 'tibs-base',
        label: 'Served with',
        type: 'single',
        required: true,
        choices: [
          { id: 'injera', label: 'With injera', extra_price_etb: 0 },
          { id: 'bread', label: 'With warm bread', extra_price_etb: 0 },
        ],
      },
      {
        id: 'tibs-spice',
        label: 'Spice level',
        type: 'single',
        required: true,
        choices: [
          { id: 'mild', label: 'Mild', extra_price_etb: 0 },
          { id: 'medium', label: 'Medium', extra_price_etb: 0 },
          { id: 'hot', label: 'Hot', extra_price_etb: 0 },
        ],
      },
    ],
  },
  {
    id: 'vegetable-pasta',
    category_id: 'main-dishes',
    name: 'Garden Vegetable Pasta',
    description: 'Sample item: Penne tossed with sautéed seasonal vegetables, garlic, and rich tomato sauce.',
    price_etb: 195,
    image_url: '/images/menu/vegetable-pasta.svg',
    is_available: true,
    sort_order: 3,
    options: [],
  },
  {
    id: 'sambusa',
    category_id: 'snacks-sweets',
    name: 'Crispy Sambusa (3 pcs)',
    description: 'Sample item: Golden crisp pastry triangles served hot with house chili dip.',
    price_etb: 110,
    image_url: '/images/menu/sambusa.svg',
    is_available: true,
    sort_order: 1,
    options: [
      {
        id: 'sambusa-filling',
        label: 'Filling',
        type: 'single',
        required: true,
        choices: [
          { id: 'lentil', label: 'Spiced lentil (fasting)', extra_price_etb: 0 },
          { id: 'beef', label: 'Seasoned beef', extra_price_etb: 20 },
        ],
      },
    ],
  },
  {
    id: 'kolo-peanuts',
    category_id: 'snacks-sweets',
    name: 'Kolo & Roasted Peanuts',
    description: 'Sample item: Traditional roasted barley, chickpeas, and peanuts seasoned lightly with salt.',
    price_etb: 60,
    image_url: '/images/menu/kolo-peanuts.svg',
    is_available: true,
    sort_order: 2,
    options: [],
  },
  {
    id: 'honey-cake',
    category_id: 'snacks-sweets',
    name: 'Highland Honey Cake',
    description: 'Sample item: Soft layered sponge cake brushed with warm Ethiopian honey.',
    price_etb: 115,
    image_url: '/images/menu/honey-cake.svg',
    is_available: false,
    sort_order: 3,
    options: [],
  },
];

export const SAMPLE_TABLES = Array.from({ length: 20 }, (_, i) => ({
  id: `table-${i + 1}`,
  number: i + 1,
  label: `Table ${i + 1}`,
  is_active: true,
}));

export function seedDatabase(db) {
  const catCount = db.prepare('SELECT COUNT(*) as count FROM categories').get().count;
  if (catCount > 0) return;

  db.exec('BEGIN');
  try {
    const insertCat = db.prepare(
      'INSERT INTO categories (id, name, sort_order) VALUES (?, ?, ?)'
    );
    for (const cat of SAMPLE_CATEGORIES) {
      insertCat.run(cat.id, cat.name, cat.sort_order);
    }

    const insertItem = db.prepare(
      `INSERT INTO menu_items (id, category_id, name, description, price_etb, image_url, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertOpt = db.prepare(
      `INSERT INTO item_options (id, item_id, label, type, required, choices_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    for (const item of SAMPLE_MENU_ITEMS) {
      insertItem.run(
        item.id,
        item.category_id,
        item.name,
        item.description,
        item.price_etb,
        item.image_url,
        item.is_available ? 1 : 0,
        item.sort_order
      );
      for (const opt of item.options) {
        insertOpt.run(
          opt.id,
          item.id,
          opt.label,
          opt.type,
          opt.required ? 1 : 0,
          JSON.stringify(opt.choices)
        );
      }
    }

    const insertTable = db.prepare(
      'INSERT INTO restaurant_tables (id, number, label, is_active) VALUES (?, ?, ?, ?)'
    );
    for (const t of SAMPLE_TABLES) {
      insertTable.run(t.id, t.number, t.label, t.is_active ? 1 : 0);
    }

    const insertUser = db.prepare(
      'INSERT INTO staff_users (id, username, name, role, password_hash) VALUES (?, ?, ?, ?, ?)'
    );
    insertUser.run('user-staff-1', 'staff', 'Abebe Tadesse (Waiter/Kitchen)', 'staff', hashPassword('staff123'));
    insertUser.run('user-manager-1', 'manager', 'Mubarek Cafe Manager', 'manager', hashPassword('manager123'));

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
