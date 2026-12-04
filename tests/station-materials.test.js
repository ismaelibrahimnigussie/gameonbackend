const test = require('node:test');
const assert = require('node:assert/strict');

const StationService = require('../src/modules/station/station.service');
const StationModel = require('../src/modules/station/station.model');
const GameModel = require('../src/modules/game/game.model');
const { resolveAvailableStationMaterial } = require('../src/modules/station/material-selection');

const original = {
  findById: StationModel.findById,
  findMaterialsByStation: StationModel.findMaterialsByStation,
  findMaterialById: StationModel.findMaterialById,
  createMaterial: StationModel.createMaterial,
  updateMaterial: StationModel.updateMaterial,
  deleteMaterial: StationModel.deleteMaterial,
  findGameById: GameModel.findById
};

function restore() {
  StationModel.findById = original.findById;
  StationModel.findMaterialsByStation = original.findMaterialsByStation;
  StationModel.findMaterialById = original.findMaterialById;
  StationModel.createMaterial = original.createMaterial;
  StationModel.updateMaterial = original.updateMaterial;
  StationModel.deleteMaterial = original.deleteMaterial;
  GameModel.findById = original.findGameById;
}

test('station materials are listed and created only within the request zone', async (t) => {
  t.after(restore);
  StationModel.findById = async () => ({ station_id: 8, game_id: 4 });
  GameModel.findById = async () => ({ game_id: 4, zone_id: 12 });
  StationModel.findMaterialsByStation = async (stationId) => [{ material_id: 3, station_id: stationId, material_name: 'Controller' }];
  let inserted;
  StationModel.createMaterial = async (material) => {
    inserted = material;
    return 3;
  };
  StationModel.findMaterialById = async (id) => ({ material_id: id, ...inserted });

  const materials = await StationService.getStationMaterials(8, 12);
  const created = await StationService.createStationMaterial(8, {
    material_name: ' Controller ',
    category: ' Gaming ',
    quantity: '2'
  }, 12);

  assert.equal(materials[0].material_name, 'Controller');
  assert.deepEqual(inserted, {
    station_id: 8,
    material_name: 'Controller',
    category: 'Gaming',
    description: null,
    quantity: 2,
    status: 'Available'
  });
  assert.equal(created.material_id, 3);
});

test('station material writes reject stations owned by another zone', async (t) => {
  t.after(restore);
  StationModel.findById = async () => ({ station_id: 8, game_id: 4 });
  GameModel.findById = async () => ({ game_id: 4, zone_id: 99 });
  StationModel.createMaterial = async () => {
    throw new Error('material should not be created');
  };

  await assert.rejects(
    StationService.createStationMaterial(8, { material_name: 'Controller' }, 12),
    /Access denied/
  );
});

test('station material quantities must be non-negative integers', async (t) => {
  t.after(restore);
  StationModel.findById = async () => ({ station_id: 8, game_id: 4 });
  GameModel.findById = async () => ({ game_id: 4, zone_id: 12 });
  StationModel.createMaterial = async () => {
    throw new Error('material should not be created');
  };

  await assert.rejects(
    StationService.createStationMaterial(8, { material_name: 'Controller', quantity: -1 }, 12),
    /non-negative integer/
  );
});

test('session material selection requires an available material when inventory exists', async (t) => {
  const originalFindMaterialsByStation = StationModel.findMaterialsByStation;
  t.after(() => {
    StationModel.findMaterialsByStation = originalFindMaterialsByStation;
  });
  StationModel.findMaterialsByStation = async () => [
    { material_id: 21, status: 'Available', quantity: 2 },
    { material_id: 22, status: 'Damaged', quantity: 1 }
  ];

  assert.equal(await resolveAvailableStationMaterial(8, 21), 21);
  await assert.rejects(resolveAvailableStationMaterial(8, null), /Choose an available material/);
  await assert.rejects(resolveAvailableStationMaterial(8, 22), /not available at this station/);
});

test('session material selection rejects stations with no usable inventory', async (t) => {
  const originalFindMaterialsByStation = StationModel.findMaterialsByStation;
  t.after(() => {
    StationModel.findMaterialsByStation = originalFindMaterialsByStation;
  });
  StationModel.findMaterialsByStation = async () => [
    { material_id: 23, status: 'In Use', quantity: 1 }
  ];

  await assert.rejects(resolveAvailableStationMaterial(8, null), /No materials are currently available/);
});
