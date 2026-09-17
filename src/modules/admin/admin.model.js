const { query } = require('../../config/database');

class AdminModel {
  static async findAll() {
    return query('SELECT admin_id, admin_name, phone, role, permissions, status, created_at FROM admins ORDER BY created_at DESC');
  }

  static async findById(id) {
    const [admin] = await query('SELECT admin_id, admin_name, phone, role, permissions, status, created_at FROM admins WHERE admin_id = ?', [id]);
    return admin;
  }

  static async findByPhone(phone) {
    const [admin] = await query('SELECT * FROM admins WHERE phone = ?', [phone]);
    return admin;
  }

  static async create(adminData) {
    const { admin_name, phone, password, role = 'Admin', permissions = null, created_by = null } = adminData;
    const result = await query(
      'INSERT INTO admins (admin_name, phone, password, role, permissions, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [admin_name, phone, password, role, permissions == null ? null : JSON.stringify(permissions), created_by]
    );
    return result.insertId;
  }

  static async update(id, adminData) {
    const fields = [];
    const values = [];
    for (const field of ['admin_name', 'phone', 'role', 'status']) {
      if (adminData[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(adminData[field]);
      }
    }
    if (adminData.password) {
      fields.push('password = ?');
      values.push(adminData.password);
    }
    if (fields.length === 0) return;
    values.push(id);
    await query(`UPDATE admins SET ${fields.join(', ')} WHERE admin_id = ?`, values);
  }

  static async updateStatus(id, status) {
    return query('UPDATE admins SET status = ? WHERE admin_id = ?', [status, id]);
  }

  static async delete(id) {
    return query('DELETE FROM admins WHERE admin_id = ?', [id]);
  }

  static async deleteMany(ids) {
    const placeholders = ids.map(() => '?').join(', ');
    return query(`DELETE FROM admins WHERE admin_id IN (${placeholders})`, ids);
  }

  static async getAdminStats(id) {
    const [stats] = await query('SELECT COUNT(*) AS total_actions FROM transactions WHERE created_by = ?', [id]);
    return stats || { total_actions: 0 };
  }
}

module.exports = AdminModel;