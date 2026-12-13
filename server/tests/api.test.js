import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createDatabase } from '../db.js';
import { createApp } from '../app.js';

async function startTestServer(options = {}) {
  const db = createDatabase(':memory:');
  const app = createApp(db, options);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    db,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          db.close();
          resolve();
        });
      }),
  };
}

async function reqJson(baseUrl, path, init = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Guest menu returns seeded categories, items, and tables', async () => {
  const srv = await startTestServer();
  try {
    const { status, data } = await reqJson(srv.baseUrl, '/api/menu');
    assert.equal(status, 200);
    assert.ok(data.categories.length >= 5);
    assert.ok(data.items.length >= 15);
    assert.equal(data.tables.length, 20);
  } finally {
    await srv.close();
  }
});

test('Order creation validates table, enforces required options, recalculates total, and deduplicates order_key', async () => {
  const srv = await startTestServer();
  try {
    // Reject invalid table 9999
    const badTable = await reqJson(srv.baseUrl, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        table_number: 9999,
        order_key: 'key-invalid-table-1',
        lines: [{ item_id: 'jimma-buna', quantity: 1, selected_options: [], note: '' }],
      }),
    });
    assert.equal(badTable.status, 400);

    // Reject missing required option on jimma-buna
    const missingOpt = await reqJson(srv.baseUrl, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        table_number: 12,
        order_key: 'key-missing-opt-1',
        lines: [{ item_id: 'jimma-buna', quantity: 1, selected_options: [], note: '' }],
      }),
    });
    assert.equal(missingOpt.status, 400);

    // Reject unavailable item (honey-cake)
    const unavail = await reqJson(srv.baseUrl, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        table_number: 12,
        order_key: 'key-unavail-1',
        lines: [{ item_id: 'honey-cake', quantity: 1, selected_options: [], note: '' }],
      }),
    });
    assert.equal(unavail.status, 409);

    // Valid order with double cup (+20 ETB -> 45+20 = 65 x 2 = 130)
    const orderPayload = {
      table_number: 12,
      order_key: 'key-unique-order-123',
      lines: [
        {
          item_id: 'jimma-buna',
          quantity: 2,
          selected_options: [
            { option_id: 'buna-size', choice_ids: ['double'] },
            { option_id: 'buna-sugar', choice_ids: ['no-sugar'] },
          ],
          note: 'Extra hot please',
        },
      ],
    };

    const first = await reqJson(srv.baseUrl, '/api/orders', {
      method: 'POST',
      body: JSON.stringify(orderPayload),
    });
    assert.equal(first.status, 201);
    assert.equal(first.data.duplicate, false);
    assert.equal(first.data.order.table_number, 12);
    assert.equal(first.data.order.total_etb, 130);
    assert.equal(first.data.order.status, 'received');

    // Duplicate submission with same order_key must return existing order without creating a second
    const second = await reqJson(srv.baseUrl, '/api/orders', {
      method: 'POST',
      body: JSON.stringify(orderPayload),
    });
    assert.equal(second.status, 200);
    assert.equal(second.data.duplicate, true);
    assert.equal(second.data.order.id, first.data.order.id);
  } finally {
    await srv.close();
  }
});

test('Waiter request prevents duplicate open identical requests per table until resolved by staff', async () => {
  const srv = await startTestServer();
  try {
    const first = await reqJson(srv.baseUrl, '/api/waiter-requests', {
      method: 'POST',
      body: JSON.stringify({ table_number: 5, type: 'Water', note: '2 glasses' }),
    });
    assert.equal(first.status, 201);
    assert.equal(first.data.duplicate, false);

    const dup = await reqJson(srv.baseUrl, '/api/waiter-requests', {
      method: 'POST',
      body: JSON.stringify({ table_number: 5, type: 'Water', note: '2 glasses' }),
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.data.duplicate, true);
    assert.equal(dup.data.request.id, first.data.request.id);
  } finally {
    await srv.close();
  }
});

test('Staff endpoints enforce authentication, valid status transitions, and manager-only roles', async () => {
  const srv = await startTestServer();
  try {
    // Unauthenticated access blocked
    const unauth = await reqJson(srv.baseUrl, '/api/staff/orders');
    assert.equal(unauth.status, 401);

    // Create an order as guest
    const created = await reqJson(srv.baseUrl, '/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        table_number: 7,
        order_key: 'key-staff-flow-1',
        lines: [{ item_id: 'mint-lemonade', quantity: 1, selected_options: [], note: '' }],
      }),
    });
    const orderId = created.data.order.id;

    // Login as staff
    const staffLogin = await reqJson(srv.baseUrl, '/api/staff/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'staff', password: 'staff123' }),
    });
    assert.equal(staffLogin.status, 200);
    const staffHeaders = { Authorization: `Bearer ${staffLogin.data.token}` };

    // Reject invalid jump received -> ready
    const badJump = await reqJson(srv.baseUrl, `/api/staff/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: staffHeaders,
      body: JSON.stringify({ status: 'ready' }),
    });
    assert.equal(badJump.status, 400);

    // Staff cannot cancel order (manager only)
    const staffCancel = await reqJson(srv.baseUrl, `/api/staff/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: staffHeaders,
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert.equal(staffCancel.status, 403);

    // Valid sequential transitions: received -> preparing -> ready -> served
    for (const next of ['preparing', 'ready', 'served']) {
      const res = await reqJson(srv.baseUrl, `/api/staff/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: staffHeaders,
        body: JSON.stringify({ status: next }),
      });
      assert.equal(res.status, 200);
      assert.equal(res.data.order.status, next);
    }

    // Staff can toggle availability, but cannot edit price
    const availOk = await reqJson(srv.baseUrl, '/api/staff/menu-items/mint-lemonade', {
      method: 'PATCH',
      headers: staffHeaders,
      body: JSON.stringify({ is_available: false }),
    });
    assert.equal(availOk.status, 200);
    assert.equal(availOk.data.item.is_available, false);

    const priceForbidden = await reqJson(srv.baseUrl, '/api/staff/menu-items/mint-lemonade', {
      method: 'PATCH',
      headers: staffHeaders,
      body: JSON.stringify({ price_etb: 999 }),
    });
    assert.equal(priceForbidden.status, 403);

    // Manager can edit price
    const mgrLogin = await reqJson(srv.baseUrl, '/api/staff/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'manager', password: 'manager123' }),
    });
    const mgrHeaders = { Authorization: `Bearer ${mgrLogin.data.token}` };

    const priceOk = await reqJson(srv.baseUrl, '/api/staff/menu-items/mint-lemonade', {
      method: 'PATCH',
      headers: mgrHeaders,
      body: JSON.stringify({ price_etb: 80 }),
    });
    assert.equal(priceOk.status, 200);
    assert.equal(priceOk.data.item.price_etb, 80);
  } finally {
    await srv.close();
  }
});
