const { query } = require('../../config/database');

const nullIfUndefined = (value) => (value === undefined ? null : value);

class CreditModel {
  static async findAllPackages() {
    return query('SELECT * FROM credit_packages ORDER BY price ASC');
  }

  static async findPackageById(id) {
    const [creditPackage] = await query('SELECT * FROM credit_packages WHERE credit_id = ?', [id]);
    return creditPackage;
  }

  static async findPackageByOfferedBy(offeredBy) {
    const [creditPackage] = await query(
      'SELECT * FROM credit_packages WHERE offered_by = ? ORDER BY credit_id DESC LIMIT 1',
      [offeredBy]
    );
    return creditPackage || null;
  }

  static async createPackage(packageData) {
    const { credit_name, credit_amount, duration_days, price, offered_by, created_by } = packageData;
    const result = await query(
      'INSERT INTO credit_packages (credit_name, credit_amount, duration_days, price, offered_by, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [
        nullIfUndefined(credit_name),
        nullIfUndefined(credit_amount),
        nullIfUndefined(duration_days),
        nullIfUndefined(price),
        nullIfUndefined(offered_by),
        nullIfUndefined(created_by),
      ]
    );
    return result.insertId;
  }

  static async updatePackage(id, packageData) {
    const { credit_name, credit_amount, duration_days, price, offered_by, updated_by } = packageData;
    return query(
      'UPDATE credit_packages SET credit_name = ?, credit_amount = ?, duration_days = ?, price = ?, offered_by = ?, updated_by = ? WHERE credit_id = ?',
      [
        nullIfUndefined(credit_name),
        nullIfUndefined(credit_amount),
        nullIfUndefined(duration_days),
        nullIfUndefined(price),
        nullIfUndefined(offered_by),
        nullIfUndefined(updated_by),
        id,
      ]
    );
  }

  static async deletePackage(id) {
    return query('DELETE FROM credit_packages WHERE credit_id = ?', [id]);
  }

  static async getZoneCredits(zoneId) {
    return query(`
      SELECT 
        zc.*,
        cp.credit_name,
        cp.credit_amount,
        cp.duration_days,
        cp.price,
        sc.cost_type,
        sc.cost_reason,
        sc.amount AS system_cost_amount
      FROM zone_credits zc
      LEFT JOIN credit_packages cp ON zc.credit_id = cp.credit_id
      LEFT JOIN system_costs sc ON zc.cost_id = sc.cost_id
      WHERE zc.zone_id = ?
      ORDER BY zc.purchased_at DESC
    `, [zoneId]);
  }

  static async getZoneCreditBalance(zoneId) {
    const [result] = await query(
      'SELECT SUM(remaining_credit) as total_balance FROM zone_credits WHERE zone_id = ?',
      [zoneId]
    );
    return result.total_balance || 0;
  }

  static async addZoneCredit(zoneCreditData) {
    const { zone_id, credit_id, cost_id, total_credit, remaining_credit } = zoneCreditData;
    const result = await query(
      'INSERT INTO zone_credits (zone_id, credit_id, cost_id, total_credit, remaining_credit, purchased_at) VALUES (?, ?, ?, ?, ?, NOW())',
      [
        nullIfUndefined(zone_id),
        nullIfUndefined(credit_id),
        nullIfUndefined(cost_id),
        nullIfUndefined(total_credit),
        nullIfUndefined(remaining_credit ?? total_credit),
      ]
    );
    return result.insertId;
  }

  static async deductZoneCredit(zoneId, amount) {
    const requested = Number(amount);
    if (!Number.isFinite(requested) || requested <= 0) throw new Error('Credit amount must be greater than zero');

    const balance = Number(await this.getZoneCreditBalance(zoneId));
    if (balance < requested) throw new Error('Insufficient credit');

    let remainingToDeduct = requested;
    const batches = await query(
      'SELECT zone_credit_id, remaining_credit FROM zone_credits WHERE zone_id = ? AND remaining_credit > 0 ORDER BY purchased_at ASC, zone_credit_id ASC',
      [zoneId]
    );

    for (const batch of batches) {
      if (remainingToDeduct <= 0) break;
      const available = Number(batch.remaining_credit);
      const deduction = Math.min(available, remainingToDeduct);
      await query(
        'UPDATE zone_credits SET remaining_credit = remaining_credit - ? WHERE zone_credit_id = ?',
        [deduction, batch.zone_credit_id]
      );
      remainingToDeduct -= deduction;
    }

    return { success: true, deducted: requested, balance: await this.getZoneCreditBalance(zoneId) };
  }
}

module.exports = CreditModel;
