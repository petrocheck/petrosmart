// backend/controllers/rateController.js
//
// Rate (Petrol/Diesel) management — reads/writes the existing
// fuel_types + fuel_price_history tables from your setup-wizard
// schema. No new tables needed.
//
// Scoping: uses req.user.pump_id, which `authenticate` (middleware/auth.js)
// already puts on every request from the JWT — same field step2Controller.js
// reads as req.pump_id via attachWizardContext. This route only needs
// `authenticate`, not the wizard-only attachWizardContext/requireOwner.

import pool from '../db.js';

// ── GET /api/rates/today ────────────────────────────────────────
// One row per active fuel type — feeds the top rate cards.
export async function getTodayRates(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT id, fuel_name, short_code, unit, current_price, updated_at
       FROM fuel_types
       WHERE pump_id = $1 AND is_active = TRUE AND deleted_at IS NULL
       ORDER BY display_order ASC`,
      [req.user.pump_id]
    );

    return res.json({ data: rows });
  } catch (err) {
    console.error("❌ getTodayRates error:", err);
    return res.status(500).json({ error: 'Failed to load today\'s rates' });
  }
}

// ── POST /api/rates ─────────────────────────────────────────────
// Body: { rates: [{ fuel_type_id, new_price }, ...] }
// Updates fuel_types.current_price and appends to the immutable
// fuel_price_history log — same pattern step2Controller.js already
// uses when prices change during the wizard.
export async function addRate(req, res) {
  const { rates } = req.body;

  if (!Array.isArray(rates) || rates.length === 0) {
    return res.status(400).json({ error: 'rates[] is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const updated = [];

    for (const { fuel_type_id, new_price } of rates) {
      const price = parseFloat(new_price);

      if (!fuel_type_id || !price || price <= 0) {
        throw new Error(`Invalid rate entry for fuel_type_id=${fuel_type_id}`);
      }

      const { rows: existing } = await client.query(
        `SELECT current_price FROM fuel_types
         WHERE id = $1 AND pump_id = $2 AND deleted_at IS NULL
         FOR UPDATE`,
        [fuel_type_id, req.user.pump_id]
      );

      if (!existing.length) {
        throw new Error(`Fuel type ${fuel_type_id} not found for this pump`);
      }

      const oldPrice = parseFloat(existing[0].current_price);
      if (oldPrice === price) continue; // no-op, skip

      await client.query(
        `UPDATE fuel_types SET current_price = $1, updated_at = now() WHERE id = $2`,
        [price, fuel_type_id]
      );

      const { rows: hist } = await client.query(
        `INSERT INTO fuel_price_history
           (fuel_type_id, pump_id, old_price, new_price, changed_by, reason)
         VALUES ($1, $2, $3, $4, $5, 'price_revision')
         RETURNING id, changed_at`,
        [fuel_type_id, req.user.pump_id, oldPrice, price, req.user.id]
      );

      updated.push({ fuel_type_id, old_price: oldPrice, new_price: price, ...hist[0] });
    }

    await client.query('COMMIT');
    return res.json({ message: 'Rate updated successfully', updated });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("❌ addRate error:", err);
    return res.status(400).json({ error: 'Failed to update rate', detail: err.message });
  } finally {
    client.release();
  }
}

// ── GET /api/rates/history ──────────────────────────────────────
// Pivoted by date: [{ date, fuels: { PET: {price, direction}, ... } }]
export async function getRateHistory(req, res) {
  const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);

  try {
    const { rows } = await pool.query(
      `SELECT
         fph.changed_at,
         ft.short_code,
         ft.fuel_name,
         ft.unit,
         fph.new_price,
         LAG(fph.new_price) OVER (
           PARTITION BY fph.fuel_type_id ORDER BY fph.changed_at
         ) AS prev_price
       FROM fuel_price_history fph
       JOIN fuel_types ft ON ft.id = fph.fuel_type_id
       WHERE fph.pump_id = $1
       ORDER BY fph.changed_at DESC`,
      [req.user.pump_id]
    );

    const byDate = new Map();
    for (const r of rows) {
      const dateKey = r.changed_at.toISOString().slice(0, 10);
      if (!byDate.has(dateKey)) byDate.set(dateKey, { date: dateKey, fuels: {} });

      const direction =
        r.prev_price == null ? 'flat'
        : parseFloat(r.new_price) > parseFloat(r.prev_price) ? 'up'
        : parseFloat(r.new_price) < parseFloat(r.prev_price) ? 'down'
        : 'flat';

      const bucket = byDate.get(dateKey).fuels;
      if (!bucket[r.short_code]) {
        bucket[r.short_code] = {
          fuel_name: r.fuel_name,
          unit: r.unit,
          price: r.new_price,
          direction,
        };
      }
    }

    const history = Array.from(byDate.values()).slice(0, limit);
    return res.json({ data: history });
  } catch (err) {
    console.error("❌ getRateHistory error:", err);
    return res.status(500).json({ error: 'Failed to load rate history' });
  }
}