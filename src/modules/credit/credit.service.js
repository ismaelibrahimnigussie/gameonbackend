const CreditModel = require('./credit.model');
const GameZoneModel = require('../gamezone/gamezone.model');
const TransactionService = require('../transaction/transaction.service');
const SystemCostModel = require('../system-cost/system-cost.model');

class CreditService {
  static async getConfiguredCostAmount(costType, specialCase = null, fallback = 1, zoneId = null) {
    const cost = await SystemCostModel.findLatestByRule(costType, specialCase, zoneId);
    if (!cost) return fallback;
    const amount = Number(cost.amount);
    if (!Number.isFinite(amount) || amount < 0) return fallback;
    return amount;
  }

  static async getRequiredConfiguredCostAmount(costType, specialCase = null, zoneId = null, fallbackCostType = null) {
    const costTypes = [costType, ...(Array.isArray(fallbackCostType) ? fallbackCostType : [fallbackCostType])].filter(Boolean);
    let cost = null;
    for (const candidateType of costTypes) {
      cost = await SystemCostModel.findLatestByRule(candidateType, specialCase, zoneId);
      if (cost) break;
    }
    if (!cost) {
      const zoneLabel = zoneId == null ? 'all zones' : `game zone ${zoneId}`;
      throw new Error(`System cost is not configured for ${costTypes.join(' or ')} on ${zoneLabel}`);
    }

    const amount = Number(cost.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error(`System cost amount is invalid for ${costType}`);
    }

    return amount;
  }

  static async getAllPackages() {
    return await CreditModel.findAllPackages();
  }

  static async getPackageById(id) {
    const creditPackage = await CreditModel.findPackageById(id);
    if (!creditPackage) {
      throw new Error('Credit package not found');
    }
    return creditPackage;
  }

  static async getRegistrationPackage() {
    return await CreditModel.findPackageByOfferedBy('Registration');
  }

  static async createPackage(packageData) {
    const packageId = await CreditModel.createPackage(packageData);
    return await CreditModel.findPackageById(packageId);
  }

  static async updatePackage(id, packageData) {
    const creditPackage = await CreditModel.findPackageById(id);
    if (!creditPackage) {
      throw new Error('Credit package not found');
    }
    await CreditModel.updatePackage(id, packageData);
    return await CreditModel.findPackageById(id);
  }

  static async deletePackage(id) {
    const creditPackage = await CreditModel.findPackageById(id);
    if (!creditPackage) {
      throw new Error('Credit package not found');
    }
    await CreditModel.deletePackage(id);
    return { message: 'Credit package deleted successfully' };
  }

  // In CreditService.js

static async getZoneCredits(zoneId, requesterZoneId = null) {
  const zone = await GameZoneModel.findById(zoneId);
  if (!zone) throw new Error('Game zone not found');

  // Optional: ownership check for game zones
  if (requesterZoneId && Number(zoneId) !== Number(requesterZoneId)) {
    throw new Error('Access denied');
  }

  return await CreditModel.getZoneCredits(zoneId);
}

static async getZoneCreditBalance(zoneId, requesterZoneId = null) {
  const zone = await GameZoneModel.findById(zoneId);
  if (!zone) throw new Error('Game zone not found');

  if (requesterZoneId && Number(zoneId) !== Number(requesterZoneId)) {
    throw new Error('Access denied');
  }

  return await CreditModel.getZoneCreditBalance(zoneId);
}

  static async addZoneCredit(zoneId, creditId = null, amount = null) {
    const zone = await GameZoneModel.findById(zoneId);
    if (!zone) {
      throw new Error('Game zone not found');
    }

    let resolvedAmount = amount;
    if (creditId !== null && creditId !== undefined && creditId !== '') {
      const creditPackage = await CreditModel.findPackageById(creditId);
      if (!creditPackage) {
        throw new Error('Credit package not found');
      }
      if (resolvedAmount === null || resolvedAmount === undefined || resolvedAmount === '') {
        resolvedAmount = Number(creditPackage.credit_amount) || 0;
      }
    }

    if (resolvedAmount === null || resolvedAmount === undefined || Number(resolvedAmount) <= 0) {
      throw new Error('Credit amount is required');
    }

    const zoneCreditId = await CreditModel.addZoneCredit({
      zone_id: zoneId,
      credit_id: creditId,
      total_credit: Number(resolvedAmount),
      remaining_credit: Number(resolvedAmount)
    });

    return { zoneCreditId, balance: await CreditModel.getZoneCreditBalance(zoneId) };
  }

  static async grantZoneCredit({
    zoneId,
    creditId = null,
    amount = null,
    transactionType = 'Manual',
    createdBy = null,
    costId = null,
    costType = 'zone_credit',
    costSpecialCase = null,
  }) {
    const zone = await GameZoneModel.findById(zoneId);
    if (!zone) {
      throw new Error('Game zone not found');
    }

    let resolvedCreditId = creditId;
    let resolvedAmount = amount;

    if (resolvedCreditId !== null && resolvedCreditId !== undefined && resolvedCreditId !== '') {
      const creditPackage = await CreditModel.findPackageById(resolvedCreditId);
      if (!creditPackage) {
        throw new Error('Credit package not found');
      }
      if (resolvedAmount === null || resolvedAmount === undefined || resolvedAmount === '') {
        resolvedAmount = Number(creditPackage.credit_amount) || 0;
      }
    }

    if (resolvedAmount === null || resolvedAmount === undefined || Number(resolvedAmount) <= 0) {
      throw new Error('Credit amount is required');
    }

    let resolvedCostId = costId;
    if (!resolvedCostId) {
      const cost = await SystemCostModel.findLatestByRule(costType, costSpecialCase, zoneId);
      resolvedCostId = cost?.cost_id || null;
    } else if (!await SystemCostModel.findById(resolvedCostId)) {
      throw new Error('System cost not found');
    }

    const zoneCreditId = await CreditModel.addZoneCredit({
      zone_id: zoneId,
      credit_id: resolvedCreditId,
      cost_id: resolvedCostId,
      total_credit: Number(resolvedAmount),
      remaining_credit: Number(resolvedAmount)
    });

    const transaction = await TransactionService.createTransaction({
      zone_id: zoneId,
      transaction_type: transactionType || 'Manual',
      credit_change: Number(resolvedAmount),
      created_by: createdBy || 1
    });

    return {
      zoneCreditId,
      transaction,
      balance: await CreditModel.getZoneCreditBalance(zoneId)
    };
  }

  static async applyRegistrationBonus(zoneId, createdBy = 1) {
    const registrationPackage = await this.getRegistrationPackage();
    if (!registrationPackage) {
      return null;
    }

    return await this.grantZoneCredit({
      zoneId,
      creditId: registrationPackage.credit_id,
      amount: registrationPackage.credit_amount,
      transactionType: 'Bonus',
      createdBy
    });
  }

  static async deductZoneCredit(zoneId, amount, createdBy = 1) {
    const zone = await GameZoneModel.findById(zoneId);
    if (!zone) {
      throw new Error('Game zone not found');
    }

    const balance = await CreditModel.getZoneCreditBalance(zoneId);
    if (balance < amount) {
      throw new Error('Insufficient credit');
    }

    const result = await CreditModel.deductZoneCredit(zoneId, amount);
    const transaction = await TransactionService.createTransaction({
      zone_id: zoneId,
      transaction_type: 'Manual',
      credit_change: -Number(amount),
      created_by: createdBy || 1
    });
    return { ...result, transaction };
  }
}

module.exports = CreditService;
