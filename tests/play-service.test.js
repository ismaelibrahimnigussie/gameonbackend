const test = require('node:test');
const assert = require('node:assert/strict');

const PlayService = require('../src/modules/play/play.service');
const PlayModel = require('../src/modules/play/play.model');
const GameDetailModel = require('../src/modules/game-detail/game-detail.model');
const PlayerModel = require('../src/modules/player/player.model');
const StationModel = require('../src/modules/station/station.model');
const CreditService = require('../src/modules/credit/credit.service');

const original = {
  getDetailWithAll: GameDetailModel.getDetailWithAll,
  create: PlayModel.create,
  findActiveByStation: PlayModel.findActiveByStation,
  findUnfinishedPlayerNamesByZone: PlayModel.findUnfinishedPlayerNamesByZone,
  addPlayersToSession: PlayModel.addPlayersToSession,
  findById: PlayModel.findById,
  getPlayerActiveSessions: PlayModel.getPlayerActiveSessions,
  findPlayerById: PlayerModel.findById,
  findByZone: PlayerModel.findByZone,
  findByUserAndStation: PlayerModel.findByUserAndStation,
  createPlayer: PlayerModel.create,
  updatePlayer: PlayerModel.update,
  getRequiredConfiguredCostAmount: CreditService.getRequiredConfiguredCostAmount
};

const findNoMaterials = async () => [];
StationModel.findMaterialsByStation = findNoMaterials;

test('createSession resolves player count and persists the selected station material', async (t) => {
  t.after(() => {
    StationModel.findMaterialsByStation = findNoMaterials;
  });
  GameDetailModel.getDetailWithAll = async () => ({
    detail_id: 9,
    zone_id: 3,
    station_id: 7,
    max_players: 3,
    station_name: 'Laser Arena',
  });

  PlayerModel.findByZone = async () => [
    { player_id: 11 },
    { player_id: 12 },
    { player_id: 13 },
    { player_id: 14 }
  ];

  PlayModel.getPlayerActiveSessions = async () => [];
  PlayModel.findActiveByStation = async () => [];
  PlayModel.findUnfinishedPlayerNamesByZone = async () => [];
  let createdSessionData = null;
  StationModel.findMaterialsByStation = async (stationId) => [
    { material_id: 45, station_id: stationId, status: 'Available', quantity: 1 }
  ];
  PlayModel.create = async (sessionData) => {
    createdSessionData = sessionData;
    return 99;
  };
  PlayModel.addPlayersToSession = async () => {};
  PlayerModel.update = async () => {};
  PlayerModel.findById = async (id) => ({ player_id: id, nickname: `Player ${id}` });
  PlayModel.findById = async () => ({
    play_id: 99,
    detail_id: 9,
    status: 'Waiting',
    invite_station: { station_id: 7, station_name: 'Laser Arena', qr_code: 'STATION-7' }
  });

  const session = await PlayService.createSession({
    detail_id: 9,
    station_id: 7,
    material_id: 45,
    player_count: 3,
    assign_random_player: true
  }, 3);

  assert.equal(session.play_id, 99);
  assert.equal(Array.isArray(session.assigned_player_ids), true);
  assert.equal(session.assigned_player_ids.length, 3);
  assert.deepEqual(createdSessionData, { detail_id: 9, mode: 'strict', material_id: 45 });
});

test('createSession reuses available random players and assigns them to the station', async () => {
  GameDetailModel.getDetailWithAll = async () => ({
    detail_id: 10,
    zone_id: 3,
    station_id: 7,
    max_players: 2,
    station_name: 'Laser Arena',
  });

  PlayerModel.findByZone = async () => [
    { player_id: 11, user_id: null, random_player_id: 101, station_id: null, nickname: 'Guest 1' },
    { player_id: 12, user_id: null, random_player_id: 102, station_id: 7, nickname: 'Guest 2' }
  ];

  const updatedPlayers = [];
  PlayModel.getPlayerActiveSessions = async () => [];
  PlayModel.findActiveByStation = async () => [];
  PlayModel.create = async () => 100;
  PlayModel.addPlayersToSession = async () => {};
  PlayerModel.create = async () => {
    throw new Error('should reuse existing players');
  };
  PlayerModel.update = async (id, data) => {
    updatedPlayers.push({ id, data });
  };
  PlayerModel.findById = async (id) => ({
    player_id: id,
    user_id: null,
    random_player_id: 100 + id,
    station_id: id === 11 ? null : 7,
    nickname: `Guest ${id}`
  });
  PlayModel.findById = async () => ({
    play_id: 100,
    detail_id: 10,
    status: 'Waiting',
    invite_station: { station_id: 7, station_name: 'Laser Arena', qr_code: 'STATION-7' }
  });

  const session = await PlayService.createSession({
    detail_id: 10,
    station_id: 7,
    player_count: 2,
    assign_random_player: true
  }, 3);

  assert.equal(session.assigned_player_ids.length, 2);
  assert.deepEqual(updatedPlayers, [{ id: 11, data: { station_id: 7 } }]);
});

test('createSession applies custom nicknames to random players when provided', async () => {
  GameDetailModel.getDetailWithAll = async () => ({
    detail_id: 11,
    zone_id: 4,
    station_id: 8,
    max_players: 2,
    station_name: 'Neo Arena'
  });

  PlayerModel.findByZone = async () => [
    { player_id: 21, nickname: 'Player 1' },
    { player_id: 22, nickname: 'Player 2' }
  ];

  PlayModel.getPlayerActiveSessions = async () => [];
  PlayModel.findActiveByStation = async () => [];
  PlayModel.create = async () => 101;
  PlayModel.addPlayersToSession = async () => {};
  PlayerModel.create = async ({ nickname }) => (nickname === 'Dragon' ? 201 : 202);
  PlayerModel.update = async () => {};
  PlayerModel.findById = async (id) => ({ player_id: id, nickname: `Player ${id}` });
  PlayModel.findById = async () => ({
    play_id: 101,
    detail_id: 11,
    status: 'Waiting',
    invite_station: { station_id: 8, station_name: 'Neo Arena', qr_code: 'STATION-8' }
  });

  const session = await PlayService.createSession({
    detail_id: 11,
    station_id: 8,
    player_count: 2,
    assign_random_player: true,
    player_nicknames: ['Dragon', 'Shadow']
  }, 4);

  assert.equal(session.play_id, 101);
  assert.equal(session.assigned_player_ids.length, 2);
  assert.equal(session.player_count, 2);
});

test('continueSession resumes a paused session before advancing the next round', async () => {
  let findByIdCalls = 0;
  GameDetailModel.findById = async () => ({
    detail_id: 18,
    extra_price: 5,
    main_price: 10,
    duration_minutes: 30,
    extra_time_minutes: 15
  });

  PlayModel.findById = async () => {
    findByIdCalls += 1;
    return findByIdCalls === 1
      ? {
          play_id: 77,
          detail_id: 18,
          status: 'Paused',
          zone_id: 12,
          play_amount: 1,
          credits_used: 10,
          total_pause_seconds: 0,
          elapsed_seconds: 1800
        }
      : {
          play_id: 77,
          detail_id: 18,
          status: 'Playing',
          zone_id: 12,
          play_amount: 2,
          credits_used: 15,
          total_pause_seconds: 0
        };
  };

  PlayModel.resumeSession = async () => {};
  PlayModel.finalizePause = async () => {};
  let continueArgs = null;
  PlayModel.continueSession = async (...args) => {
    continueArgs = args;
  };
  CreditService.getRequiredConfiguredCostAmount = async () => 5;
  CreditService.getZoneCreditBalance = async () => 100;
  CreditService.deductZoneCredit = async () => {};
  const TransactionService = require('../src/modules/transaction/transaction.service');
  TransactionService.createTransaction = async () => {};

  const session = await PlayService.continueSession(77, 12);

  assert.equal(session.status, 'Playing');
  assert.equal(session.play_amount, 2);
  assert.deepEqual(continueArgs, [77, 2, 11]);
});

test('createSession allows random matches to exceed the configured max when the request asks for more players', async () => {
  GameDetailModel.getDetailWithAll = async () => ({
    detail_id: 12,
    zone_id: 5,
    station_id: 9,
    max_players: 2,
    station_name: 'Orbit Arena'
  });

  PlayerModel.findByZone = async () => [
    { player_id: 31 },
    { player_id: 32 },
    { player_id: 33 },
    { player_id: 34 },
    { player_id: 35 }
  ];

  PlayModel.getPlayerActiveSessions = async () => [];
  PlayModel.findActiveByStation = async () => [];
  PlayModel.create = async () => 200;
  PlayModel.addPlayersToSession = async () => {};
  PlayerModel.create = async ({ nickname }) => {
    const offsets = { A: 301, B: 302, C: 303, D: 304, E: 305 };
    return offsets[nickname];
  };
  PlayerModel.update = async () => {};
  PlayerModel.findById = async (id) => ({ player_id: id, nickname: `Player ${id}` });
  PlayModel.findById = async () => ({
    play_id: 200,
    detail_id: 12,
    status: 'Waiting',
    invite_station: { station_id: 9, station_name: 'Orbit Arena', qr_code: 'STATION-9' }
  });

  const session = await PlayService.createSession({
    detail_id: 12,
    station_id: 9,
    player_count: 5,
    assign_random_player: true,
    player_nicknames: ['A', 'B', 'C', 'D', 'E']
  }, 5);

  assert.equal(session.play_id, 200);
  assert.equal(session.assigned_player_ids.length, 5);
  assert.equal(session.player_count, 5);
});

test('createSession rejects a second active session on the same station', async () => {
  GameDetailModel.getDetailWithAll = async () => ({
    detail_id: 22,
    zone_id: 6,
    station_id: 14,
    max_players: 1
  });
  PlayModel.findActiveByStation = async () => [{ play_id: 301, status: 'Playing' }];

  await assert.rejects(
    () => PlayService.createSession({ detail_id: 22, assign_random_player: false }, 6),
    /station already has an active session/
  );
});

test('ensureUserPlayerForStation creates a player for a registered user scanning a QR station', async () => {
  PlayerModel.findByUserAndStation = async () => null;
  PlayerModel.create = async () => 77;
  PlayerModel.findById = async () => ({
    player_id: 77,
    user_id: 5,
    station_id: 7,
    nickname: 'Ali'
  });

  const player = await PlayService.ensureUserPlayerForStation({
    user_id: 5,
    station_id: 7,
    nickname: 'Ali'
  });

  assert.equal(player.player_id, 77);
  assert.equal(player.nickname, 'Ali');
});

test('normalizeSessionPricing separates base, extra round, extra time, and total costs', async () => {
  const pricing = PlayService.normalizeSessionPricing({
    main_price: 10,
    extra_price: 5,
    play_amount: 3,
    extra_time_count: 2,
    credits_used: 4
  });

  assert.equal(pricing.round_count, 3);
  assert.equal(pricing.extra_round_count, 2);
  assert.equal(pricing.session_main_price, 10);
  assert.equal(pricing.extra_round_price, 20);
  assert.equal(pricing.extra_time_price, 10);
  assert.equal(pricing.user_paid_amount, 40);
  assert.equal(pricing.system_paid_amount, 4);
  assert.equal(pricing.total_paid_amount, 44);
});

test('getSessionById hydrates session players for display', async () => {
  PlayModel.findById = async () => ({
    play_id: 500,
    zone_id: 8,
    detail_id: 22,
    status: 'Playing',
    player_ids: '11,12',
    player_names: 'Guest A, Guest B',
    main_price: 10,
    extra_price: 5,
    play_amount: 1,
    extra_time_count: 0,
    credits_used: 1
  });
  PlayerModel.findById = async (id) => ({
    player_id: id,
    nickname: `Player ${id}`
  });

  const session = await PlayService.getSessionById(500);

  assert.deepEqual(session.players.map((player) => player.nickname), ['Player 11', 'Player 12']);
});

test('continueSession only advances a flexible round early after a player leaves in that round', async () => {
  const previous = {
    findById: PlayModel.findById,
    findSessionPlayers: PlayModel.findSessionPlayers,
    findRoundHistory: PlayModel.findRoundHistory,
    continueSession: PlayModel.continueSession,
    findDetailById: GameDetailModel.findById,
    ensureNotAwaitingPayment: PlayService.ensureNotAwaitingPayment,
    recordRoundResults: PlayService.recordRoundResults,
    recordSessionTransition: PlayService.recordSessionTransition,
    returnEnrichedSession: PlayService.returnEnrichedSession,
    getRequiredConfiguredCostAmount: CreditService.getRequiredConfiguredCostAmount
  };

  try {
    const session = {
      play_id: 700,
      detail_id: 30,
      status: 'Playing',
      mode: 'flexible',
      zone_id: 12,
      play_amount: 1,
      elapsed_seconds: 0,
      extra_time_count: 0
    };
    let roundHistory = [];
    let continued = false;
    PlayModel.findById = async () => session;
    PlayModel.findSessionPlayers = async () => [
      { session_player_id: 1, player_id: 11, joined_at: new Date().toISOString() }
    ];
    PlayModel.findRoundHistory = async () => roundHistory;
    PlayModel.continueSession = async () => { continued = true; };
    GameDetailModel.findById = async () => ({
      duration_minutes: 30,
      extra_time_minutes: 15
    });
    PlayService.ensureNotAwaitingPayment = async () => {};
    PlayService.recordRoundResults = async () => {};
    PlayService.recordSessionTransition = async () => {};
    PlayService.returnEnrichedSession = async () => ({ play_id: 700, status: 'Playing' });
    CreditService.getRequiredConfiguredCostAmount = async () => 0;

    await assert.rejects(
      () => PlayService.continueSession(700, 12, [], { allowEarlyFlexibleAdvance: true }),
      /current round must finish/
    );
    assert.equal(continued, false);

    roundHistory = [{ round_number: 1, event_type: 'player_left' }];
    const result = await PlayService.continueSession(700, 12, [], { allowEarlyFlexibleAdvance: true });
    assert.equal(result.play_id, 700);
    assert.equal(continued, true);
  } finally {
    PlayModel.findById = previous.findById;
    PlayModel.findSessionPlayers = previous.findSessionPlayers;
    PlayModel.findRoundHistory = previous.findRoundHistory;
    PlayModel.continueSession = previous.continueSession;
    GameDetailModel.findById = previous.findDetailById;
    PlayService.ensureNotAwaitingPayment = previous.ensureNotAwaitingPayment;
    PlayService.recordRoundResults = previous.recordRoundResults;
    PlayService.recordSessionTransition = previous.recordSessionTransition;
    PlayService.returnEnrichedSession = previous.returnEnrichedSession;
    CreditService.getRequiredConfiguredCostAmount = previous.getRequiredConfiguredCostAmount;
  }
});

test.after(async () => {
  GameDetailModel.getDetailWithAll = original.getDetailWithAll;
  PlayModel.create = original.create;
  PlayModel.findActiveByStation = original.findActiveByStation;
  PlayModel.findUnfinishedPlayerNamesByZone = original.findUnfinishedPlayerNamesByZone;
  PlayModel.addPlayersToSession = original.addPlayersToSession;
  PlayModel.findById = original.findById;
  PlayModel.getPlayerActiveSessions = original.getPlayerActiveSessions;
  PlayerModel.findByZone = original.findByZone;
  PlayerModel.findByUserAndStation = original.findByUserAndStation;
  PlayerModel.findById = original.findPlayerById;
  PlayerModel.create = original.createPlayer;
  PlayerModel.update = original.updatePlayer;
  CreditService.getRequiredConfiguredCostAmount = original.getRequiredConfiguredCostAmount;
});
