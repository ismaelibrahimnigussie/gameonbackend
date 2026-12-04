const test = require('node:test');
const assert = require('node:assert/strict');

const AdminService = require('../src/modules/admin/admin.service');
const AdminModel = require('../src/modules/admin/admin.model');
const { comparePassword } = require('../src/config/auth');

test('updateAdmin hashes a changed password before persisting it', async () => {
  const original = {
    findById: AdminModel.findById,
    update: AdminModel.update
  };
  let updatedData;

  AdminModel.findById = async () => ({ admin_id: 1 });
  AdminModel.update = async (_id, data) => {
    updatedData = data;
  };

  try {
    await AdminService.updateAdmin(1, { password: 'new-password' });

    assert.notEqual(updatedData.password, 'new-password');
    assert.equal(await comparePassword('new-password', updatedData.password), true);
  } finally {
    AdminModel.findById = original.findById;
    AdminModel.update = original.update;
  }
});