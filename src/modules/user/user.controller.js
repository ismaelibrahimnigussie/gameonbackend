const UserService = require('./user.service');
const { successResponse, errorResponse } = require('../../utils/response');

class UserController {
  // Get all users (Admin only)
  static async getAllUsers(req, res) {
    try {
      const users = await UserService.getAllUsers();
      return successResponse(res, users, 'Users fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  // Get user by ID (Admin only)
  static async getUserById(req, res) {
    try {
      const user = await UserService.getUserById(req.params.id);
      return successResponse(res, user, 'User fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  // Get current user profile (User only)
  static async getProfile(req, res) {
    try {
      const userId = req.user.userId;
      const user = await UserService.getCurrentUser(userId);
      return successResponse(res, user, 'Profile fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  // Update current user profile (User only)
  static async updateProfile(req, res) {
    try {
      const userId = req.user.userId;
      const user = await UserService.updateUser(userId, req.body);
      return successResponse(res, user, 'Profile updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  // Update user by ID (Admin only)
  static async updateUser(req, res) {
    try {
      const user = await UserService.updateUser(req.params.id, req.body);
      return successResponse(res, user, 'User updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  // Get current user stats (User only)
  static async getMyStats(req, res) {
    try {
      const userId = req.user.userId;
      const stats = await UserService.getUserStats(userId);
      return successResponse(res, stats, 'Your stats fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  // Get user stats by ID (Admin only)
  static async getUserStats(req, res) {
    try {
      const stats = await UserService.getUserStats(req.params.id);
      return successResponse(res, stats, 'User stats fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }
}

module.exports = UserController;