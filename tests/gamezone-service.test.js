const test = require('node:test');
const assert = require('node:assert/strict');

const GameZoneService = require('../src/modules/gamezone/gamezone.service');
const GameZoneModel = require('../src/modules/gamezone/gamezone.model');

const withModelStubs = async (stubs, run) => {
  const originals = Object.fromEntries(Object.keys(stubs).map((name) => [name, GameZoneModel[name]]));
  Object.assign(GameZoneModel, stubs);
  try {
    return await run();
  } finally {
    Object.assign(GameZoneModel, originals);
  }
};

test('deleteZones deduplicates IDs and deletes the validated batch', async () => {
  let deletedIds;

  const result = await withModelStubs({
    findById: async (id) => ({ zone_id: id }),
    hasRelatedRecords: async () => false,
    deleteMany: async (ids) => {
      deletedIds = ids;
    }
  }, () => GameZoneService.deleteZones([2, '2', 4]));

  assert.deepEqual(deletedIds, [2, 4]);
  assert.deepEqual(result, { deleted: 2, zone_ids: [2, 4] });
});

test('deleteZones deletes none when any selected zone has related records', async () => {
  let deleteCalled = false;

  await withModelStubs({
    findById: async (id) => ({ zone_id: id }),
    hasRelatedRecords: async (id) => id === 2,
    deleteMany: async () => {
      deleteCalled = true;
    }
  }, async () => {
    await assert.rejects(GameZoneService.deleteZones([2, 4]), /IDs: 2/);
  });

  assert.equal(deleteCalled, false);
});

test('createStaffAccount creates only a hashed staff credential scoped to its zone', async () => {
  let insertedRole;

  const account = await withModelStubs({
    findRoleByPhone: async () => null,
    createRole: async (role) => {
      insertedRole = role;
      return { insertId: 19 };
    }
  }, () => GameZoneService.createStaffAccount(7, {
    name: 'Test Staff',
    phone: '0912345678',
    password: 'temporary-password',
    role: 'staff'
  }));

  assert.equal(insertedRole.zoneId, 7);
  assert.equal(insertedRole.name, 'Test Staff');
  assert.equal(insertedRole.role, 'staff');
  assert.equal(insertedRole.phone, '0912345678');
  assert.notEqual(insertedRole.password, 'temporary-password');
  assert.equal(account.account_id, 19);
  assert.equal(account.is_active, 1);
});

test('createStaffAccount rejects an already used phone number', async () => {
  let insertCalled = false;

  await withModelStubs({
    findRoleByPhone: async () => ({ account_id: 8 }),
    createRole: async () => {
      insertCalled = true;
    }
  }, async () => {
    await assert.rejects(
      GameZoneService.createStaffAccount(7, {
        name: 'Test Staff',
        phone: '0912345678',
        password: 'temporary-password',
        role: 'staff'
      }),
      /already exists/
    );
  });

  assert.equal(insertCalled, false);
});

test('setStaffAccountActive scopes status changes to the current zone', async () => {
  let updateArgs;

  const account = await withModelStubs({
    findRoleAccount: async () => ({ account_id: 19, role: 'staff' }),
    setRoleAccountActive: async (...args) => {
      updateArgs = args;
      return { affectedRows: 1 };
    }
  }, () => GameZoneService.setStaffAccountActive(7, 19, false));

  assert.deepEqual(updateArgs, [7, 19, false, true]);
  assert.deepEqual(account, { account_id: 19, is_active: false });
});

test('setStaffAccountActive rejects accounts outside the requested zone', async () => {
  await withModelStubs({
    findRoleAccount: async () => null,
    setRoleAccountActive: async () => ({ affectedRows: 0 })
  }, async () => {
    await assert.rejects(GameZoneService.setStaffAccountActive(7, 19, false), /not found in this game zone/);
  });
});

test('managers can manage staff, manager, and gamer accounts', async () => {
  let insertCount = 0;
  const stubs = {
    findRoleByPhone: async () => null,
    createRole: async () => {
      insertCount += 1;
      return { insertId: 20 };
    }
  };

  await withModelStubs(stubs, async () => {
    const result = await GameZoneService.createStaffAccount(7, {
      name: 'Staff Member',
      phone: '0912345678',
      password: 'temporary-password',
      role: 'staff'
    }, 'manager');
    assert.equal(result.role, 'staff');

    const managerResult = await GameZoneService.createStaffAccount(7, {
      name: 'Zone Manager',
      phone: '0912345679',
      password: 'temporary-password',
      role: 'manager'
    }, 'manager');
    const gamerResult = await GameZoneService.createStaffAccount(7, {
      name: 'Floor Gamer',
      phone: '0912345680',
      password: 'temporary-password',
      role: 'gamer'
    }, 'manager');
    assert.equal(managerResult.role, 'manager');
    assert.equal(gamerResult.role, 'gamer');
  });

  assert.equal(insertCount, 3);
});

test('role account updates cannot target a different zone', async () => {
  let updated = false;

  await withModelStubs({
    findRoleAccount: async () => null,
    updateRoleAccount: async () => {
      updated = true;
    }
  }, async () => {
    await assert.rejects(
      GameZoneService.updateRoleAccount(7, 88, {
        name: 'Not mine',
        phone: '0912345678',
        role: 'staff'
      }, 'owner'),
      /not found in this game zone/
    );
  });

  assert.equal(updated, false);
});

test('profile updates apply account identity to the authenticated role account', async () => {
  let profileUpdate;
  const zone = { zone_id: 7, zone_name: 'Arcade One', address: 'Main Street', is_verified: 1 };
  const account = {
    account_id: 19,
    name: 'Manager One',
    phone: '0912345678',
    role: 'manager',
    password: 'stored-password',
    is_active: 1
  };

  const profile = await withModelStubs({
    findById: async () => zone,
    findRoleAuthStateWithPassword: async () => account,
    findRoleAuthState: async () => account,
    updateMyProfile: async (...args) => {
      profileUpdate = args;
      Object.assign(zone, {
        zone_name: args[2].zoneName,
        address: args[2].address
      });
      Object.assign(account, {
        name: args[2].name,
        phone: args[2].phone
      });
    }
  }, () => GameZoneService.updateMyProfile(7, 19, {
    zone_name: 'Arcade Two',
    address: 'New Street',
    owner_name: 'Manager Updated',
    owner_phone: '0912345678'
  }));

  assert.deepEqual(profileUpdate, [7, 19, {
    zoneName: 'Arcade Two',
    address: 'New Street',
    name: 'Manager Updated',
    phone: '0912345678',
    password: 'stored-password'
  }]);
  assert.equal(profile.name, 'Manager Updated');
  assert.equal(profile.role, 'manager');
  assert.equal(profile.owner_name, 'Manager Updated');
});

test('getMyProfile returns the authenticated role account identity', async () => {
  const profile = await withModelStubs({
    findById: async () => ({
      zone_id: 7,
      zone_name: 'Arcade One',
      address: 'Main Street',
      is_verified: 1
    }),
    findRoleAuthState: async () => ({
      name: 'Floor Staff',
      phone: '0912345678',
      role: 'staff',
      is_active: 1
    })
  }, () => GameZoneService.getMyProfile(7, 19));

  assert.equal(profile.name, 'Floor Staff');
  assert.equal(profile.phone, '0912345678');
  assert.equal(profile.owner_name, 'Floor Staff');
  assert.equal(profile.account_id, 19);
  assert.equal(profile.role, 'staff');
});