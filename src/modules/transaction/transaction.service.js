const TransactionModel = require('./transaction.model');
const GameZoneModel = require('../gamezone/gamezone.model');
const PlaySessionModel = require('../play/play.model');

class TransactionService {
  static async getAllTransactions() {
    return await TransactionModel.findAll();
  }

  static async getTransactionById(id) {
    const transaction = await TransactionModel.findById(id);
    if (!transaction) {
      throw new Error('Transaction not found');
    }
    return transaction;
  }

  static async getTransactionsByZone(zoneId) {
    const zone = await GameZoneModel.findById(zoneId);
    if (!zone) {
      throw new Error('Game zone not found');
    }
    return await TransactionModel.findByZone(zoneId);
  }

  static async getTransactionsByPlay(playId) {
    const play = await PlaySessionModel.findById(playId);
    if (!play) {
      throw new Error('Play session not found');
    }
    return await TransactionModel.findByPlay(playId);
  }

  static async createTransaction(transactionData) {
    // Validate zone exists
    if (transactionData.zone_id) {
      const zone = await GameZoneModel.findById(transactionData.zone_id);
      if (!zone) {
        throw new Error('Game zone not found');
      }
    }

    // Validate play exists
    if (transactionData.play_id) {
      const play = await PlaySessionModel.findById(transactionData.play_id);
      if (!play) {
        throw new Error('Play session not found');
      }
    }

    const transactionId = await TransactionModel.create(transactionData);
    return await TransactionModel.findById(transactionId);
  }

  static async getTransactionStats() {
    return await TransactionModel.getTransactionStats();
  }

  static async getZoneTransactionStats(zoneId) {
    const zone = await GameZoneModel.findById(zoneId);
    if (!zone) {
      throw new Error('Game zone not found');
    }
    return await TransactionModel.getZoneTransactionStats(zoneId);
  }
}

module.exports = TransactionService;