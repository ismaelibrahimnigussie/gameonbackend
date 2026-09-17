const TransactionService = require('./transaction.service');
const { successResponse, errorResponse } = require('../../utils/response');

class TransactionController {
  static async getAllTransactions(req, res) {
    try {
      const transactions = await TransactionService.getAllTransactions();
      return successResponse(res, transactions, 'Transactions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getTransactionById(req, res) {
    try {
      const transaction = await TransactionService.getTransactionById(req.params.id);
      return successResponse(res, transaction, 'Transaction fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async getTransactionsByZone(req, res) {
    try {
      const transactions = await TransactionService.getTransactionsByZone(req.params.zoneId);
      return successResponse(res, transactions, 'Transactions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async getTransactionsByPlay(req, res) {
    try {
      const transactions = await TransactionService.getTransactionsByPlay(req.params.playId);
      return successResponse(res, transactions, 'Transactions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async createTransaction(req, res) {
    try {
      const transaction = await TransactionService.createTransaction(req.body);
      return successResponse(res, transaction, 'Transaction created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getTransactionStats(req, res) {
    try {
      const stats = await TransactionService.getTransactionStats();
      return successResponse(res, stats, 'Transaction stats fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getZoneTransactionStats(req, res) {
    try {
      const stats = await TransactionService.getZoneTransactionStats(req.params.zoneId);
      return successResponse(res, stats, 'Zone transaction stats fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }
}

module.exports = TransactionController;