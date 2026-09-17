const { query } = require('../../config/database');

const nullIfUndefined = (value) => (value === undefined ? null : value);

class TransactionModel {
  static async findAll() {
    return query('SELECT * FROM credit_transactions ORDER BY created_at DESC');
  }

  static async findById(id) {
    const [transaction] = await query('SELECT * FROM credit_transactions WHERE transaction_id = ?', [id]);
    return transaction;
  }

  static async findByZone(zoneId) {
    return query('SELECT * FROM credit_transactions WHERE zone_id = ? ORDER BY created_at DESC', [zoneId]);
  }

  static async findByPlay(playId) {
    return query('SELECT * FROM credit_transactions WHERE play_id = ? ORDER BY created_at DESC', [playId]);
  }

  static async create(transactionData) {
    const { zone_id, play_id, transaction_type, credit_change, created_by } = transactionData;
    const result = await query(
      'INSERT INTO credit_transactions (zone_id, play_id, transaction_type, credit_change, created_by, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
      [
        nullIfUndefined(zone_id),
        nullIfUndefined(play_id),
        nullIfUndefined(transaction_type),
        nullIfUndefined(credit_change),
        nullIfUndefined(created_by),
      ]
    );
    return result.insertId;
  }

  static async getTransactionStats() {
    const [stats] = await query(`
      SELECT 
        COUNT(*) as total_transactions,
        SUM(CASE WHEN transaction_type = 'Purchase' THEN credit_change ELSE 0 END) as total_purchases,
        SUM(CASE WHEN transaction_type = 'Play' THEN credit_change ELSE 0 END) as total_plays,
        SUM(CASE WHEN transaction_type = 'Bonus' THEN credit_change ELSE 0 END) as total_bonus,
        SUM(CASE WHEN transaction_type = 'Refund' THEN credit_change ELSE 0 END) as total_refunds
      FROM credit_transactions
    `);
    return stats;
  }

  static async getZoneTransactionStats(zoneId) {
    const [stats] = await query(`
      SELECT 
        COUNT(*) as total_transactions,
        SUM(CASE WHEN transaction_type = 'Purchase' THEN credit_change ELSE 0 END) as total_purchases,
        SUM(CASE WHEN transaction_type = 'Play' THEN credit_change ELSE 0 END) as total_plays,
        SUM(CASE WHEN transaction_type = 'Bonus' THEN credit_change ELSE 0 END) as total_bonus,
        SUM(CASE WHEN transaction_type = 'Refund' THEN credit_change ELSE 0 END) as total_refunds
      FROM credit_transactions
      WHERE zone_id = ?
    `, [zoneId]);
    return stats;
  }
}

module.exports = TransactionModel;
