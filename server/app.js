import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createAuthHelpers, SESSION_IDLE_MS } from './auth.js';

const ALLOWED_WAITER_TYPES = new Set([
  'Assistance',
  'Napkins / Cutlery',
  'Water',
  'The bill',
  'Other',
]);

const NEXT_STATUS = {
  received: 'preparing',
  preparing: 'ready',
  ready: 'served',
};

function cleanText(value, maxLen = 200) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function hydrateMenuItem(row, optionsRows) {
  return {
    id: row.id,
    category_id: row.category_id,
    name: row.name,
    description: row.description,
    price_etb: row.price_etb,
    image_url: row.image_url,
    is_available: Boolean(row.is_available),
    sort_order: row.sort_order,
    options: optionsRows
      .filter((opt) => opt.item_id === row.id)
      .map((opt) => ({
        id: opt.id,
        item_id: opt.item_id,
        label: opt.label,
        type: opt.type,
        required: Boolean(opt.required),
        choices: JSON.parse(opt.choices_json || '[]'),
      })),
  };
}

function hydrateOrders(db, orderRows) {
  if (!orderRows.length) return [];
  const placeholders = orderRows.map(() => '?').join(',');
  const lineRows = db
    .prepare(`SELECT * FROM order_lines WHERE order_id IN (${placeholders}) ORDER BY rowid ASC`)
    .all(...orderRows.map((o) => o.id));

  const byOrder = new Map();
  for (const line of lineRows) {
    if (!byOrder.has(line.order_id)) byOrder.set(line.order_id, []);
    byOrder.get(line.order_id).push({
      id: line.id,
      item_id: line.item_id,
      item_name_snapshot: line.item_name_snapshot,
      unit_price_snapshot: line.unit_price_snapshot,
      quantity: line.quantity,
      chosen_options: JSON.parse(line.chosen_options_json || '[]'),
      note: line.note,
    });
  }

  return orderRows.map((o) => ({
    id: o.id,
    order_number: o.order_number,
    order_key: o.order_key,
    table_number: o.table_number,
    status: o.status,
    total_etb: o.total_etb,
    created_at: o.created_at,
    updated_at: o.updated_at,
    lines: byOrder.get(o.id) || [],
  }));
}

function generateOrderNumber(db) {
  const row = db.prepare('SELECT COUNT(*) as count FROM orders').get();
  const seq = 101 + Number(row?.count || 0);
  return `JSC-${seq}`;
}

export function createApp(db, options = {}) {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  const auth = createAuthHelpers(db, options.sessionIdleMs || SESSION_IDLE_MS);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'server', time: new Date().toISOString() });
  });

  app.get('/api/menu', (_req, res) => {
    const categories = db.prepare('SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, name ASC').all();
    const itemRows = db
      .prepare('SELECT * FROM menu_items ORDER BY sort_order ASC, name ASC')
      .all();
    const optionRows = db.prepare('SELECT * FROM item_options').all();
    const tables = db
      .prepare('SELECT id, number, label, is_active FROM restaurant_tables WHERE is_active = 1 ORDER BY number ASC')
      .all()
      .map((t) => ({ ...t, is_active: Boolean(t.is_active) }));

    res.json({
      categories,
      items: itemRows.map((row) => hydrateMenuItem(row, optionRows)),
      tables,
    });
  });

  app.post('/api/orders', (req, res) => {
    const { table_number, order_key, lines } = req.body || {};

    const tableNum = Number(table_number);
    if (!Number.isInteger(tableNum) || tableNum <= 0) {
      return res.status(400).json({ error: 'Please select a valid table number before ordering.' });
    }

    const validTable = db
      .prepare('SELECT number FROM restaurant_tables WHERE number = ? AND is_active = 1')
      .get(tableNum);
    if (!validTable) {
      return res.status(400).json({ error: `Table ${tableNum} is not an active cafe table.` });
    }

    const key = cleanText(order_key, 120);
    if (!key || key.length < 8) {
      return res.status(400).json({ error: 'Missing valid order key for duplicate protection.' });
    }

    // Duplicate protection: return existing order if order_key was already processed
    const existing = db.prepare('SELECT * FROM orders WHERE order_key = ?').get(key);
    if (existing) {
      const [hydrated] = hydrateOrders(db, [existing]);
      return res.status(200).json({ order: hydrated, duplicate: true });
    }

    if (!Array.isArray(lines) || lines.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    const resolvedLines = [];
    const unavailableNames = [];
    let totalEtb = 0;

    for (const rawLine of lines) {
      const itemId = cleanText(rawLine?.item_id, 80);
      const quantity = Number(rawLine?.quantity);
      if (!itemId || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return res.status(400).json({ error: 'Each order line must have a valid item and quantity between 1 and 20.' });
      }

      const item = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(itemId);
      if (!item) {
        return res.status(400).json({ error: 'One of the items in your cart no longer exists on the menu.' });
      }
      if (!item.is_available) {
        unavailableNames.push(item.name);
        continue;
      }

      const itemOptions = db.prepare('SELECT * FROM item_options WHERE item_id = ?').all(item.id);
      const requestedSelections = Array.isArray(rawLine?.selected_options) ? rawLine.selected_options : [];

      const chosenSummary = [];
      let extrasPrice = 0;

      for (const opt of itemOptions) {
        const choices = JSON.parse(opt.choices_json || '[]');
        const reqSel = requestedSelections.find((s) => s?.option_id === opt.id);
        const choiceIds = Array.isArray(reqSel?.choice_ids) ? reqSel.choice_ids : [];

        if (opt.required && choiceIds.length === 0) {
          return res.status(400).json({
            error: `Please choose "${opt.label}" for ${item.name}.`,
          });
        }

        if (opt.type === 'single' && choiceIds.length > 1) {
          return res.status(400).json({
            error: `Only one choice allowed for "${opt.label}" on ${item.name}.`,
          });
        }

        const matchedLabels = [];
        for (const cid of choiceIds) {
          const found = choices.find((c) => c.id === cid);
          if (!found) {
            return res.status(400).json({
              error: `Invalid option choice selected for ${item.name}.`,
            });
          }
          extrasPrice += Number(found.extra_price_etb || 0);
          matchedLabels.push({
            id: found.id,
            label: found.label,
            extra_price_etb: Number(found.extra_price_etb || 0),
          });
        }

        if (matchedLabels.length > 0) {
          chosenSummary.push({
            option_id: opt.id,
            option_label: opt.label,
            choices: matchedLabels,
          });
        }
      }

      const unitPrice = Number(item.price_etb) + extrasPrice;
      totalEtb += unitPrice * quantity;

      resolvedLines.push({
        id: crypto.randomUUID(),
        item_id: item.id,
        item_name_snapshot: item.name,
        unit_price_snapshot: unitPrice,
        quantity,
        chosen_options_json: JSON.stringify(chosenSummary),
        note: cleanText(rawLine?.note, 180),
      });
    }

    if (unavailableNames.length > 0) {
      return res.status(409).json({
        error: `Unavailable items cannot be ordered: ${unavailableNames.join(', ')}. Please remove them from your cart.`,
        unavailable_items: unavailableNames,
      });
    }

    const orderId = crypto.randomUUID();
    const orderNumber = generateOrderNumber(db);
    const now = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(
        `INSERT INTO orders (id, order_number, order_key, table_number, status, total_etb, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'received', ?, ?, ?)`
      ).run(orderId, orderNumber, key, tableNum, totalEtb, now, now);

      const insertLine = db.prepare(
        `INSERT INTO order_lines (id, order_id, item_id, item_name_snapshot, unit_price_snapshot, quantity, chosen_options_json, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const line of resolvedLines) {
        insertLine.run(
          line.id,
          orderId,
          line.item_id,
          line.item_name_snapshot,
          line.unit_price_snapshot,
          line.quantity,
          line.chosen_options_json,
          line.note
        );
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const [hydrated] = hydrateOrders(db, [created]);
    return res.status(201).json({ order: hydrated, duplicate: false });
  });

  app.get('/api/orders/:id', (req, res) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    const [hydrated] = hydrateOrders(db, [order]);
    return res.json({ order: hydrated });
  });

  app.post('/api/waiter-requests', (req, res) => {
    const { table_number, type, note } = req.body || {};
    const tableNum = Number(table_number);
    if (!Number.isInteger(tableNum) || tableNum <= 0) {
      return res.status(400).json({ error: 'Please select a valid table number first.' });
    }
    const validTable = db
      .prepare('SELECT number FROM restaurant_tables WHERE number = ? AND is_active = 1')
      .get(tableNum);
    if (!validTable) {
      return res.status(400).json({ error: `Table ${tableNum} is not an active cafe table.` });
    }

    const reqType = cleanText(type, 50);
    if (!ALLOWED_WAITER_TYPES.has(reqType)) {
      return res.status(400).json({ error: 'Please choose what you need from the waiter.' });
    }

    const cleanNote = cleanText(note, 160);

    // Rate limit: prevent spamming identical open requests for the same table
    const existingOpen = db
      .prepare(
        `SELECT * FROM waiter_requests
         WHERE table_number = ? AND type = ? AND status = 'open'
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(tableNum, reqType);

    if (existingOpen) {
      return res.status(200).json({ request: existingOpen, duplicate: true });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO waiter_requests (id, table_number, type, note, status, created_at, resolved_at)
       VALUES (?, ?, ?, ?, 'open', ?, NULL)`
    ).run(id, tableNum, reqType, cleanNote, now);

    const created = db.prepare('SELECT * FROM waiter_requests WHERE id = ?').get(id);
    return res.status(201).json({ request: created, duplicate: false });
  });

  app.get('/api/waiter-requests/table/:tableNumber', (req, res) => {
    const tableNum = Number(req.params.tableNumber);
    if (!Number.isInteger(tableNum) || tableNum <= 0) {
      return res.status(400).json({ error: 'Invalid table number.' });
    }
    const open = db
      .prepare(
        `SELECT * FROM waiter_requests WHERE table_number = ? AND status = 'open' ORDER BY created_at DESC`
      )
      .all(tableNum);
    return res.json({ requests: open });
  });

  // ---- Staff authentication ----

  app.post('/api/staff/login', (req, res) => {
    const { username, password } = req.body || {};
    const result = auth.login(username, password);
    if (!result) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    return res.json(result);
  });

  app.post('/api/staff/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      auth.logout(authHeader.slice(7).trim());
    }
    return res.json({ ok: true });
  });

  app.get('/api/staff/me', auth.requireStaff, (req, res) => {
    return res.json({ user: req.staffUser, expiresAt: req.staffSession.expiresAt });
  });

  // ---- Staff orders board ----

  app.get('/api/staff/orders', auth.requireStaff, (req, res) => {
    const sortDir = req.query.sort === 'oldest' ? 'ASC' : 'DESC';
    const rows = db.prepare(`SELECT * FROM orders ORDER BY created_at ${sortDir}`).all();
    return res.json({ orders: hydrateOrders(db, rows) });
  });

  app.patch('/api/staff/orders/:id/status', auth.requireStaff, (req, res) => {
    const { status } = req.body || {};
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    if (status === 'cancelled') {
      if (req.staffUser.role !== 'manager') {
        return res.status(403).json({ error: 'Only managers can cancel orders.' });
      }
      if (order.status === 'served' || order.status === 'cancelled') {
        return res.status(400).json({ error: 'Completed or cancelled orders cannot be cancelled.' });
      }
    } else {
      const expectedNext = NEXT_STATUS[order.status];
      if (!expectedNext || status !== expectedNext) {
        return res.status(400).json({
          error: `Invalid status transition from "${order.status}" to "${status}".`,
        });
      }
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now, order.id);
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
    const [hydrated] = hydrateOrders(db, [updated]);
    return res.json({ order: hydrated });
  });

  // ---- Staff waiter requests ----

  app.get('/api/staff/waiter-requests', auth.requireStaff, (_req, res) => {
    const requests = db
      .prepare('SELECT * FROM waiter_requests ORDER BY CASE WHEN status = \'open\' THEN 0 ELSE 1 END, created_at DESC')
      .all();
    return res.json({ requests });
  });

  app.patch('/api/staff/waiter-requests/:id', auth.requireStaff, (req, res) => {
    const existing = db.prepare('SELECT * FROM waiter_requests WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Waiter request not found.' });
    }
    if (existing.status === 'resolved') {
      return res.json({ request: existing });
    }
    const now = new Date().toISOString();
    db.prepare(`UPDATE waiter_requests SET status = 'resolved', resolved_at = ? WHERE id = ?`).run(
      now,
      existing.id
    );
    const updated = db.prepare('SELECT * FROM waiter_requests WHERE id = ?').get(existing.id);
    return res.json({ request: updated });
  });

  // ---- Staff & Manager menu management ----

  app.patch('/api/staff/menu-items/:id', auth.requireStaff, (req, res) => {
    const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Menu item not found.' });
    }

    const body = req.body || {};
    const hasEditFields =
      body.name !== undefined ||
      body.description !== undefined ||
      body.price_etb !== undefined ||
      body.category_id !== undefined ||
      body.image_url !== undefined ||
      body.options !== undefined;

    if (hasEditFields && req.staffUser.role !== 'manager') {
      return res.status(403).json({
        error: 'Only managers can edit item details or prices. Staff can toggle availability.',
      });
    }

    const nextAvailable =
      body.is_available !== undefined ? (body.is_available ? 1 : 0) : existing.is_available;

    const nextName = body.name !== undefined ? cleanText(body.name, 90) : existing.name;
    const nextDesc = body.description !== undefined ? cleanText(body.description, 260) : existing.description;
    const nextPrice =
      body.price_etb !== undefined ? Math.max(0, Math.round(Number(body.price_etb))) : existing.price_etb;
    const nextCategory = body.category_id !== undefined ? cleanText(body.category_id, 60) : existing.category_id;
    const nextImage = body.image_url !== undefined ? cleanText(body.image_url, 260) : existing.image_url;

    if (!nextName || !Number.isFinite(nextPrice) || nextPrice <= 0) {
      return res.status(400).json({ error: 'Item name and positive ETB price are required.' });
    }

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE menu_items
         SET name = ?, description = ?, price_etb = ?, category_id = ?, image_url = ?, is_available = ?
         WHERE id = ?`
      ).run(nextName, nextDesc, nextPrice, nextCategory, nextImage, nextAvailable, existing.id);

      if (Array.isArray(body.options)) {
        db.prepare('DELETE FROM item_options WHERE item_id = ?').run(existing.id);
        const insertOpt = db.prepare(
          'INSERT INTO item_options (id, item_id, label, type, required, choices_json) VALUES (?, ?, ?, ?, ?, ?)'
        );
        for (const opt of body.options) {
          const optId = cleanText(opt.id, 60) || crypto.randomUUID();
          const optLabel = cleanText(opt.label, 60);
          const optType = opt.type === 'multiple' ? 'multiple' : 'single';
          const optRequired = opt.required ? 1 : 0;
          const choices = Array.isArray(opt.choices)
            ? opt.choices
                .map((c) => ({
                  id: cleanText(c.id, 60) || crypto.randomUUID(),
                  label: cleanText(c.label, 60),
                  extra_price_etb: Math.max(0, Math.round(Number(c.extra_price_etb || 0))),
                }))
                .filter((c) => c.label)
            : [];
          if (optLabel && choices.length > 0) {
            insertOpt.run(optId, existing.id, optLabel, optType, optRequired, JSON.stringify(choices));
          }
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updatedRow = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(existing.id);
    const optRows = db.prepare('SELECT * FROM item_options WHERE item_id = ?').all(existing.id);
    return res.json({ item: hydrateMenuItem(updatedRow, optRows) });
  });

  app.post('/api/staff/menu-items', auth.requireStaff, auth.requireManager, (req, res) => {
    const body = req.body || {};
    const name = cleanText(body.name, 90);
    const description = cleanText(body.description, 260);
    const priceEtb = Math.round(Number(body.price_etb));
    const categoryId = cleanText(body.category_id, 60);
    const imageUrl = cleanText(body.image_url, 260) || '/images/menu/jimma-buna.jpg';

    if (!name || !categoryId || !Number.isFinite(priceEtb) || priceEtb <= 0) {
      return res.status(400).json({ error: 'Name, category, and positive ETB price are required.' });
    }

    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
    if (!cat) {
      return res.status(400).json({ error: 'Selected category does not exist.' });
    }

    const id = `item-${crypto.randomUUID().slice(0, 8)}`;
    const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM menu_items').get().m;

    db.prepare(
      `INSERT INTO menu_items (id, category_id, name, description, price_etb, image_url, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, categoryId, name, description, priceEtb, imageUrl, body.is_available === false ? 0 : 1, maxSort + 1);

    const created = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
    return res.status(201).json({ item: hydrateMenuItem(created, []) });
  });

  app.delete('/api/staff/menu-items/:id', auth.requireStaff, auth.requireManager, (req, res) => {
    const existing = db.prepare('SELECT id FROM menu_items WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Menu item not found.' });
    }
    db.prepare('DELETE FROM menu_items WHERE id = ?').run(existing.id);
    return res.json({ ok: true });
  });

  app.post('/api/staff/categories', auth.requireStaff, auth.requireManager, (req, res) => {
    const name = cleanText(req.body?.name, 60);
    if (!name) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const id = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `cat-${Date.now()}`;
    const existing = db.prepare('SELECT id FROM categories WHERE id = ?').get(id);
    if (existing) {
      return res.status(409).json({ error: 'A category with a similar name already exists.' });
    }
    const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM categories').get().m;
    db.prepare('INSERT INTO categories (id, name, sort_order) VALUES (?, ?, ?)').run(id, name, maxSort + 1);
    const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    return res.status(201).json({ category: created });
  });

  app.delete('/api/staff/categories/:id', auth.requireStaff, auth.requireManager, (req, res) => {
    const count = db.prepare('SELECT COUNT(*) as c FROM menu_items WHERE category_id = ?').get(req.params.id).c;
    if (count > 0) {
      return res.status(409).json({ error: 'Move or remove items in this category before deleting it.' });
    }
    db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
    return res.json({ ok: true });
  });

  // Serve built frontend if dist/ exists
  const distDir = options.distDir || path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
