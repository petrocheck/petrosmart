// backend/controllers/nozzleController.js
//
// Standalone CRUD for nozzles, separate from the setup-wizard flow
// in controllers/wizard/step4Controller.js (which bulk-replaces all
// pumps/nozzles at once during onboarding). This is for day-to-day
// management after setup: add/edit/retire individual nozzles.
//
// Scoping: req.user.pump_id, same as rateController.js.

import pool from '../db.js';

// ── GET /api/nozzles ──────────────────────────────────────────────
// Full list with joins, plus summary counts for the stat cards.
export async function getNozzles(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT
         n.id, n.nozzle_number, n.nozzle_label,
         n.opening_reading, n.current_reading,
         n.is_active, n.created_at,
         dp.id AS dispensing_pump_id, dp.pump_machine_name, dp.pump_number,
         t.id  AS tank_id, t.tank_name,
         ft.id AS fuel_type_id, ft.fuel_name, ft.short_code
       FROM nozzles n
       JOIN dispensing_pumps dp ON dp.id = n.dispensing_pump_id
       JOIN tanks t             ON t.id  = n.tank_id
       JOIN fuel_types ft       ON ft.id = n.fuel_type_id
       WHERE n.pump_id = $1 AND n.deleted_at IS NULL
       ORDER BY dp.pump_number ASC, n.nozzle_number ASC`,
      [req.user.pump_id]
    );

    const total = rows.length;
    const active = rows.filter(r => r.is_active).length;
    const inactive = total - active;

    return res.json({
      data: rows,
      summary: {
        total,
        active,
        inactive,
        out_of_service: 0, // not tracked in schema yet — see note in module docs
      },
    });
  } catch (err) {
    console.error("❌ getNozzles error:", err);
    return res.status(500).json({ error: 'Failed to load nozzles' });
  }
}

// ── GET /api/nozzles/options ────────────────────────────────────
// Dropdown data for the Add/Edit modal: dispensing pumps + tanks.
export async function getNozzleOptions(req, res) {
  try {
    const { rows: dispensingPumps } = await pool.query(
      `SELECT id, pump_machine_name, pump_number, nozzle_count
       FROM dispensing_pumps
       WHERE pump_id = $1 AND is_active = TRUE AND deleted_at IS NULL
       ORDER BY pump_number ASC`,
      [req.user.pump_id]
    );

    const { rows: tanks } = await pool.query(
      `SELECT t.id, t.tank_name, t.tank_number, t.fuel_type_id,
              ft.fuel_name, ft.short_code
       FROM tanks t
       JOIN fuel_types ft ON ft.id = t.fuel_type_id
       WHERE t.pump_id = $1 AND t.is_active = TRUE AND t.deleted_at IS NULL
       ORDER BY t.tank_number ASC`,
      [req.user.pump_id]
    );

    // Nozzle numbers already used per dispensing pump, so the UI can
    // offer only the free slots (1-4) instead of guessing.
    const { rows: taken } = await pool.query(
      `SELECT dispensing_pump_id, nozzle_number
       FROM nozzles
       WHERE pump_id = $1 AND deleted_at IS NULL`,
      [req.user.pump_id]
    );

    return res.json({ dispensingPumps, tanks, taken });
  } catch (err) {
    console.error("❌ getNozzleOptions error:", err);
    return res.status(500).json({ error: 'Failed to load nozzle form options' });
  }
}

// ── POST /api/nozzles ───────────────────────────────────────────
// Body: { dispensing_pump_id, tank_id, nozzle_label?, opening_reading? }
// fuel_type_id is derived from the chosen tank so it can never
// mismatch — the DB trigger (check_nozzle_tank_consistency) also
// double-checks this, but deriving it avoids the round-trip error.
export async function createNozzle(req, res) {
  const { dispensing_pump_id, tank_id, nozzle_label, opening_reading } = req.body;

  if (!dispensing_pump_id || !tank_id) {
    return res.status(400).json({ error: 'dispensing_pump_id and tank_id are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: tankRows } = await client.query(
      `SELECT fuel_type_id FROM tanks
       WHERE id = $1 AND pump_id = $2 AND deleted_at IS NULL`,
      [tank_id, req.user.pump_id]
    );
    if (!tankRows.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Tank not found for this pump' });
    }
    const fuel_type_id = tankRows[0].fuel_type_id;

    const { rows: dpRows } = await client.query(
      `SELECT id FROM dispensing_pumps
       WHERE id = $1 AND pump_id = $2 AND deleted_at IS NULL`,
      [dispensing_pump_id, req.user.pump_id]
    );
    if (!dpRows.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Dispensing pump not found' });
    }

    // Next free nozzle_number (1-4) on this dispensing pump
    const { rows: used } = await client.query(
      `SELECT nozzle_number FROM nozzles
       WHERE dispensing_pump_id = $1 AND deleted_at IS NULL`,
      [dispensing_pump_id]
    );
    const usedNumbers = new Set(used.map(r => r.nozzle_number));
    let nextNumber = null;
    for (let i = 1; i <= 4; i++) {
      if (!usedNumbers.has(i)) { nextNumber = i; break; }
    }
    if (nextNumber === null) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'This dispensing pump already has the maximum of 4 nozzles' });
    }

    const { rows } = await client.query(
      `INSERT INTO nozzles (
         pump_id, dispensing_pump_id, tank_id, fuel_type_id,
         nozzle_number, nozzle_label, opening_reading, current_reading, is_active
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,TRUE)
       RETURNING *`,
      [
        req.user.pump_id, dispensing_pump_id, tank_id, fuel_type_id,
        nextNumber, nozzle_label?.trim() || `NOZ ${String(nextNumber).padStart(2, '0')}`,
        parseFloat(opening_reading || 0),
      ]
    );

    await client.query('COMMIT');
    return res.status(201).json({ message: 'Nozzle added successfully', data: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("❌ createNozzle error:", err);
    if (err.code === '23505') {
      return res.status(400).json({ error: 'That nozzle number is already in use on this pump. Please refresh and try again.' });
    }
    return res.status(500).json({ error: 'Failed to add nozzle', detail: err.message });
  } finally {
    client.release();
  }
}

// ── PUT /api/nozzles/:id ────────────────────────────────────────
// Body: { tank_id?, nozzle_label?, opening_reading?, is_active? }
export async function updateNozzle(req, res) {
  const { id } = req.params;
  const { tank_id, nozzle_label, opening_reading, is_active } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: existingRows } = await client.query(
      `SELECT * FROM nozzles WHERE id = $1 AND pump_id = $2 AND deleted_at IS NULL FOR UPDATE`,
      [id, req.user.pump_id]
    );
    if (!existingRows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Nozzle not found' });
    }
    const existing = existingRows[0];

    let fuel_type_id = existing.fuel_type_id;
    let newTankId = existing.tank_id;

    if (tank_id && tank_id !== existing.tank_id) {
      const { rows: tankRows } = await client.query(
        `SELECT fuel_type_id FROM tanks WHERE id = $1 AND pump_id = $2 AND deleted_at IS NULL`,
        [tank_id, req.user.pump_id]
      );
      if (!tankRows.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Tank not found for this pump' });
      }
      newTankId = tank_id;
      fuel_type_id = tankRows[0].fuel_type_id;
    }

    const { rows } = await client.query(
      `UPDATE nozzles SET
         tank_id         = $1,
         fuel_type_id    = $2,
         nozzle_label    = COALESCE($3, nozzle_label),
         opening_reading = COALESCE($4, opening_reading),
         is_active       = COALESCE($5, is_active),
         updated_at      = now()
       WHERE id = $6
       RETURNING *`,
      [
        newTankId, fuel_type_id,
        nozzle_label?.trim() || null,
        opening_reading !== undefined ? parseFloat(opening_reading) : null,
        is_active !== undefined ? is_active : null,
        id,
      ]
    );

    await client.query('COMMIT');
    return res.json({ message: 'Nozzle updated successfully', data: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error("❌ updateNozzle error:", err);
    if (err.message?.includes('current_reading')) {
      return res.status(400).json({ error: 'Opening reading cannot exceed the current meter reading' });
    }
    return res.status(500).json({ error: 'Failed to update nozzle', detail: err.message });
  } finally {
    client.release();
  }
}

// ── DELETE /api/nozzles/:id ─────────────────────────────────────
// Soft delete. Nulls nozzle_number first so the
// UNIQUE(dispensing_pump_id, nozzle_number) constraint doesn't
// block re-adding a nozzle in that slot later — same fix pattern
// used in controllers/wizard/step4Controller.js.
export async function deleteNozzle(req, res) {
  const { id } = req.params;

  try {
    const { rows } = await pool.query(
      `UPDATE nozzles
       SET nozzle_number = NULL,
           deleted_at    = now(),
           deleted_by    = $1,
           is_active     = FALSE,
           updated_at    = now()
       WHERE id = $2 AND pump_id = $3 AND deleted_at IS NULL
       RETURNING id`,
      [req.user.id, id, req.user.pump_id]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Nozzle not found' });
    }

    return res.json({ message: 'Nozzle removed successfully' });
  } catch (err) {
    console.error("❌ deleteNozzle error:", err);
    return res.status(500).json({ error: 'Failed to remove nozzle' });
  }
}