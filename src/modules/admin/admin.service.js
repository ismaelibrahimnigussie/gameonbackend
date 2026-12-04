const { hashPassword } = require('../../config/auth');
const AdminModel = require('./admin.model');

class AdminService {
  static async getAllAdmins() {
    return await AdminModel.findAll();
  }

  static async getAdminById(id) {
    const admin = await AdminModel.findById(id);
    if (!admin) {
      throw new Error('Admin not found');
    }
    return admin;
  }

  static async createAdmin(adminData) {
    const existingAdmin = await AdminModel.findByPhone(adminData.phone);
    if (existingAdmin) {
      throw new Error('Admin with this phone number already exists');
    }

    const hashedPassword = await hashPassword(adminData.password);
    const adminId = await AdminModel.create({
      ...adminData,
      password: hashedPassword
    });

    return await AdminModel.findById(adminId);
  }

  static async updateAdmin(id, adminData) {
    const admin = await AdminModel.findById(id);
    if (!admin) {
      throw new Error('Admin not found');
    }

    const updatedAdminData = { ...adminData };
    if (updatedAdminData.password) {
      updatedAdminData.password = await hashPassword(updatedAdminData.password);
    }

    await AdminModel.update(id, updatedAdminData);
    return await AdminModel.findById(id);
  }

  static async updateAdminStatus(id, status) {
    const admin = await AdminModel.findById(id);
    if (!admin) {
      throw new Error('Admin not found');
    }

    await AdminModel.updateStatus(id, status);
    return await AdminModel.findById(id);
  }

  static async deleteAdmin(id) {
    const admin = await AdminModel.findById(id);
    if (!admin) {
      throw new Error('Admin not found');
    }

    await AdminModel.delete(id);
    return { message: 'Admin deleted successfully' };
  }

  static async deleteAdmins(ids = []) {
    const normalizedIds = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter((id) => Number.isInteger(id) && id > 0))];
    if (normalizedIds.length === 0) throw new Error('At least one admin ID is required');
    const existing = await Promise.all(normalizedIds.map((id) => AdminModel.findById(id)));
    if (existing.some((admin) => !admin)) throw new Error('One or more admins were not found');
    await AdminModel.deleteMany(normalizedIds);
    return { deleted: normalizedIds.length, admin_ids: normalizedIds };
  }

  static async getAdminStats(id) {
    const admin = await AdminModel.findById(id);
    if (!admin) {
      throw new Error('Admin not found');
    }

    return await AdminModel.getAdminStats(id);
  }
}

module.exports = AdminService;