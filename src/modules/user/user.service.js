const UserModel = require('./user.model');

class UserService {
  static async getAllUsers() {
    return await UserModel.findAll();
  }

  static async getUserById(id) {
    const user = await UserModel.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    return user;
  }

  static async getCurrentUser(userId) {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }
    return user;
  }

  static async updateUser(id, userData) {
    const user = await UserModel.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    
    if (userData.phone && userData.phone !== user.phone) {
      const existingUser = await UserModel.findByPhone(userData.phone);
      if (existingUser && existingUser.user_id !== parseInt(id)) {
        throw new Error('Phone number already in use');
      }
    }
    
    if (userData.username && userData.username !== user.username) {
      const existingUser = await UserModel.findByUsername(userData.username);
      if (existingUser && existingUser.user_id !== parseInt(id)) {
        throw new Error('Username already taken');
      }
    }
    
    await UserModel.updateProfile(id, userData);
    return await UserModel.findById(id);
  }

  static async getUserStats(id) {
    const user = await UserModel.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    return await UserModel.getUserStats(id);
  }
}

module.exports = UserService;