const SystemCostModel = require('./system-cost.model');

class SystemCostService {
  static normalize(data = {}) {
    const amount = Number(data.amount);
    const specialCase = String(data.cost_special_case || '').trim();
    if (!String(data.cost_type || '').trim()) throw new Error('Cost type is required');
    if (!String(data.cost_reason || '').trim()) throw new Error('Cost reason is required');
    if (!Number.isInteger(amount) || amount < 0) throw new Error('Cost amount must be a whole number zero or greater');
    const scope = String(data.scope || 'all').trim().toLowerCase();
    const zoneId = data.zone_id === '' || data.zone_id == null ? null : Number(data.zone_id);
    if (!['all', 'specific'].includes(scope)) throw new Error('Cost scope must be all or specific');
    if (scope === 'specific' && (!Number.isInteger(zoneId) || zoneId <= 0)) throw new Error('A game zone is required for a specific cost');
    if (scope === 'all' && zoneId !== null) throw new Error('An all-zones cost cannot have a game zone');
    return {
      cost_type: String(data.cost_type).trim().toLowerCase().replace(/[\s-]+/g, '_').slice(0, 50),
      cost_reason: String(data.cost_reason).trim().slice(0, 255),
      amount,
      cost_special_case: specialCase ? specialCase.slice(0, 50) : null,
      scope,
      zone_id: zoneId,
      description: data.description ? String(data.description).trim().slice(0, 500) : null
    };
  }

  static async getAll() { return SystemCostModel.findAll(); }

  static async getById(id) {
    const cost = await SystemCostModel.findById(id);
    if (!cost) throw new Error('System cost not found');
    return cost;
  }

  static async create(data, adminId) {
    const normalized = this.normalize(data);
    if (await SystemCostModel.findConflictingRule(normalized)) {
      throw new Error(normalized.scope === 'all'
        ? 'Only one all-zones system cost is allowed'
        : 'A cost already exists for this game zone, cost type, and special case');
    }
    const costId = await SystemCostModel.create({ ...normalized, created_by: adminId });
    return this.getById(costId);
  }

  static async update(id, data, adminId) {
    await this.getById(id);
    const normalized = this.normalize(data);
    if (await SystemCostModel.findConflictingRule(normalized, id)) {
      throw new Error(normalized.scope === 'all'
        ? 'Only one all-zones system cost is allowed'
        : 'A cost already exists for this game zone, cost type, and special case');
    }
    await SystemCostModel.update(id, { ...normalized, updated_by: adminId });
    return this.getById(id);
  }

  static async delete(id) {
    await this.getById(id);
    try {
      await SystemCostModel.delete(id);
    } catch (error) {
      if (error.code === 'ER_ROW_IS_REFERENCED_2') throw new Error('This cost is already used by zone credits');
      throw error;
    }
    return { message: 'System cost deleted successfully' };
  }
}

module.exports = SystemCostService;
