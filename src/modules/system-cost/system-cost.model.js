const { query } = require('../../config/database');

const nullable = (value) => (value === undefined ? null : value);

class SystemCostModel {
  static async findAll() {
    return query('SELECT * FROM system_costs ORDER BY created_at DESC, cost_id DESC');
  }

  static async findById(id) {
    const [cost] = await query('SELECT * FROM system_costs WHERE cost_id = ?', [id]);
    return cost;
  }

  static async findLatestByRule(costType, specialCase = null, zoneId = null) {
    const [cost] = await query(
      `SELECT * FROM system_costs
      WHERE REPLACE(REPLACE(LOWER(TRIM(cost_type)), ' ', '_'), '-', '_') = ?
         AND COALESCE(NULLIF(TRIM(cost_special_case), ''), '') = COALESCE(NULLIF(TRIM(?), ''), '')
         AND ((LOWER(TRIM(scope)) = 'specific' AND zone_id = ?) OR COALESCE(NULLIF(LOWER(TRIM(scope)), ''), 'all') = 'all')
       ORDER BY CASE WHEN LOWER(TRIM(scope)) = 'specific' AND zone_id = ? THEN 0 ELSE 1 END,
                updated_at DESC, cost_id DESC LIMIT 1`,
      [costType, specialCase, zoneId, zoneId]
    );
    return cost || null;
  }

  static async findConflictingRule(data, excludeId = null) {
    if (data.scope === 'all') {
      const [cost] = await query(
        `SELECT cost_id FROM system_costs
         WHERE COALESCE(NULLIF(LOWER(TRIM(scope)), ''), 'all') = 'all' AND (? IS NULL OR cost_id <> ?)
         LIMIT 1`,
        [excludeId, excludeId]
      );
      return cost || null;
    }

    const [cost] = await query(
      `SELECT cost_id FROM system_costs
      WHERE REPLACE(REPLACE(LOWER(TRIM(cost_type)), ' ', '_'), '-', '_') = ?
         AND COALESCE(NULLIF(TRIM(cost_special_case), ''), '') = COALESCE(NULLIF(TRIM(?), ''), '')
         AND scope = ?
         AND ((scope = 'all' AND zone_id IS NULL) OR (scope = 'specific' AND zone_id = ?))
         AND (? IS NULL OR cost_id <> ?)
       LIMIT 1`,
      [data.cost_type, data.cost_special_case, data.scope, nullable(data.zone_id), excludeId, excludeId]
    );
    return cost || null;
  }

  static async create(data) {
    const result = await query(
      `INSERT INTO system_costs
        (cost_type, cost_reason, amount, cost_special_case, scope, zone_id, description, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.cost_type, data.cost_reason, data.amount, nullable(data.cost_special_case), data.scope, nullable(data.zone_id), nullable(data.description), nullable(data.created_by)]
    );
    return result.insertId;
  }

  static async update(id, data) {
    return query(
      `UPDATE system_costs SET cost_type = ?, cost_reason = ?, amount = ?,
       cost_special_case = ?, scope = ?, zone_id = ?, description = ?, updated_by = ? WHERE cost_id = ?`,
      [data.cost_type, data.cost_reason, data.amount, nullable(data.cost_special_case), data.scope, nullable(data.zone_id), nullable(data.description), nullable(data.updated_by), id]
    );
  }

  static async delete(id) {
    return query('DELETE FROM system_costs WHERE cost_id = ?', [id]);
  }
}

module.exports = SystemCostModel;
