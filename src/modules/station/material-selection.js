const StationModel = require('./station.model');

async function resolvePlayerMaterials(stationId, playerIds, requestedMaterialIds) {
  const players = Array.isArray(playerIds) ? playerIds : [];
  const requested = Array.isArray(requestedMaterialIds) ? requestedMaterialIds : [];
  const hasRequestedMaterials = requested.some((materialId) => materialId !== null && materialId !== undefined && materialId !== '');

  if (stationId === undefined || stationId === null || stationId === '') {
    if (hasRequestedMaterials) throw new Error('Selected material does not belong to a station');
    return players.map(() => null);
  }

  const materials = await StationModel.findMaterialsByStation(stationId);
  const availableMaterials = materials.filter((material) => (
    material.status === 'Available' && Number(material.quantity) > 0
  ));

  if (players.length === 0) {
    if (hasRequestedMaterials) throw new Error('There are no players to assign these materials to');
    return [];
  }
  if (materials.length > 0 && availableMaterials.length === 0) {
    throw new Error('No materials are currently available at this station');
  }
  if (availableMaterials.length === 0) {
    if (hasRequestedMaterials) throw new Error('Selected material is not available at this station');
    return players.map(() => null);
  }
  if (requested.length !== players.length) {
    throw new Error('Choose one available material for each player');
  }

  const counts = new Map();
  const availableById = new Map(availableMaterials.map((material) => [Number(material.material_id), material]));
  return requested.map((requestedId) => {
    const materialId = Number(requestedId);
    const material = availableById.get(materialId);
    if (!requestedId || !material) {
      throw new Error('Choose an available material for each player');
    }
    const count = (counts.get(materialId) || 0) + 1;
    if (count > Number(material.quantity)) {
      throw new Error(`${material.material_name} does not have enough quantity for these players`);
    }
    counts.set(materialId, count);
    return material.material_id;
  });
}

module.exports = { resolvePlayerMaterials };