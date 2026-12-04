const PlayModel = require('./play.model');
const GameDetailModel = require('../game-detail/game-detail.model');
const GameModel = require('../game/game.model');
const PlayerModel = require('../player/player.model');
const CreditService = require('../credit/credit.service');
const TransactionService = require('../transaction/transaction.service');
const { resolvePlayerMaterials } = require('../station/material-selection');

class PlayService {
  static normalizePlayMode(mode) {
    return String(mode || 'strict').toLowerCase() === 'flexible' ? 'flexible' : 'strict';
  }

  static safeParseJson(value) {
    if (value == null || value === '') return null;
    if (typeof value === 'object') return value;
    try {
      return JSON.parse(value);
    } catch (error) {
      return null;
    }
  }

  static buildSessionSnapshot(session) {
    if (!session || typeof session !== 'object') return null;

    const normalized = this.normalizeSessionPricing(session);
    const players = Array.isArray(session.players)
      ? session.players.map((player) => ({
          session_player_id: player.session_player_id ?? null,
          player_id: player.player_id ?? null,
          nickname: player.nickname ?? player.username ?? null,
          username: player.username ?? null,
          random_player_id: player.random_player_id ?? null,
          user_id: player.user_id ?? null,
          station_id: player.station_id ?? null
        }))
      : [];

    const playerIds = players.length > 0
      ? players.map((player) => player.player_id).filter(Boolean)
      : String(session.player_ids || '')
          .split(',')
          .map((value) => Number(value.trim()))
          .filter((value) => Number.isFinite(value) && value > 0);

    const playerNames = players.length > 0
      ? players.map((player) => player.nickname || player.username).filter(Boolean)
      : String(session.player_names || '')
          .split(',')
          .map((name) => name.trim())
          .filter(Boolean);

    return {
      play_id: normalized.play_id ?? null,
      status: normalized.status ?? null,
      play_amount: normalized.play_amount ?? null,
      round_number: normalized.status === 'Waiting'
        ? 0
        : Math.max(Number(normalized.play_amount ?? 1), 1),
      started_at: normalized.started_at ?? null,
      ended_at: normalized.ended_at ?? null,
      paused_at: normalized.paused_at ?? null,
      total_pause_seconds: Number(normalized.total_pause_seconds || 0),
      extra_time_count: Number(normalized.extra_time_count || 0),
      elapsed_seconds: Number(normalized.elapsed_seconds || 0),
      credits_used: Number(normalized.credits_used || 0),
      detail_id: normalized.detail_id ?? null,
      station_id: normalized.station_id ?? null,
      station_name: normalized.station_name ?? null,
      game_id: normalized.game_id ?? null,
      game_name: normalized.game_name ?? null,
      game_rule: normalized.game_rule ?? null,
      duration_minutes: normalized.duration_minutes ?? null,
      extra_time_minutes: normalized.extra_time_minutes ?? null,
      main_price: normalized.main_price ?? null,
      extra_price: normalized.extra_price ?? null,
      zone_id: normalized.zone_id ?? null,
      zone_name: normalized.zone_name ?? null,
      round_count: normalized.round_count ?? null,
      user_paid_amount: normalized.user_paid_amount ?? null,
      system_paid_amount: normalized.system_paid_amount ?? null,
      total_paid_amount: normalized.total_paid_amount ?? null,
      player_ids: playerIds,
      player_names: playerNames,
      players
    };
  }

  static async recordRoundEvent(entry = {}) {
    const {
      play_id,
      session_player_id,
      event_type,
      round_number = null,
      status_before = null,
      status_after = null,
      snapshot_before = null,
      snapshot_after = null
    } = entry;

    if (!play_id || !event_type || session_player_id == null) return null;

    return PlayModel.addRoundHistory({
      play_id,
      session_player_id,
      round_number,
      event_type,
      status_before,
      status_after,
      snapshot_before,
      snapshot_after
    });
  }

  static async recordSessionTransition(id, eventType, beforeSession, afterSession, roundNumber = null) {
    const hydratedBefore = await this.hydrateSessionPlayers(beforeSession);
    const hydratedAfter = await this.hydrateSessionPlayers(afterSession);
    const resolvedRoundNumber = roundNumber ?? (
      hydratedAfter?.status === 'Waiting'
        ? 0
        : Math.max(Number(hydratedAfter?.play_amount ?? 1), 1)
    );
    const sessionPlayers = await PlayModel.findSessionPlayers(id);

    if (sessionPlayers.length === 0) return [];

    const snapshotBefore = this.buildSessionSnapshot(hydratedBefore);
    const snapshotAfter = this.buildSessionSnapshot(hydratedAfter);
    const inserts = [];

    for (const sessionPlayer of sessionPlayers) {
      inserts.push(
        this.recordRoundEvent({
          play_id: id,
          session_player_id: sessionPlayer.session_player_id,
          event_type: eventType,
          round_number: resolvedRoundNumber,
          status_before: hydratedBefore?.status ?? null,
          status_after: hydratedAfter?.status ?? null,
          snapshot_before: snapshotBefore,
          snapshot_after: snapshotAfter
        })
      );
    }

    return Promise.all(inserts);
  }

  static async returnEnrichedSession(id) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    return this.enrichSession(await this.hydrateSessionPlayers(session));
  }

  static async hydrateSessionPlayers(session) {
    if (!session || typeof session !== 'object') return session;
    if (Array.isArray(session.players) && session.players.length > 0 && session.players.some((player) => player?.session_player_id != null)) {
      return session;
    }

    if (!session.play_id) return session;

    const sessionPlayers = await PlayModel.findSessionPlayers(session.play_id);
    if (sessionPlayers.length > 0) {
      return {
        ...session,
        players: sessionPlayers.map((player) => ({
          session_player_id: player.session_player_id ?? null,
          player_id: player.player_id ?? null,
          joined_at: player.joined_at ?? null,
          left_at: player.left_at ?? null,
          nickname: player.nickname || player.username || `Player ${player.player_id}`,
          username: player.username || null,
          random_player_id: player.random_player_id ?? null,
          user_id: player.user_id ?? null,
          station_id: player.station_id ?? null
        }))
      };
    }

    const rawPlayerIds = String(session.player_ids || '')
      .split(',')
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isFinite(value) && value > 0);

    if (rawPlayerIds.length === 0) return session;

    const players = await Promise.all(
      rawPlayerIds.map(async (playerId) => {
        const player = await PlayerModel.findById(playerId);
        if (!player) return null;
        return {
          player_id: player.player_id ?? playerId,
          nickname: player.nickname || player.username || `Player ${playerId}`,
          username: player.username || null,
          random_player_id: player.random_player_id ?? null,
          user_id: player.user_id ?? null,
          station_id: player.station_id ?? null
        };
      })
    );

    return {
      ...session,
      players: players.filter(Boolean)
    };
  }

  static async hydrateSessions(sessions = []) {
    return Promise.all((Array.isArray(sessions) ? sessions : []).map((session) => this.hydrateSessionPlayers(session)));
  }

  static normalizeSessionPricing(session) {
    if (!session || typeof session !== 'object') return session;

    const mainPrice = Number(session.main_price ?? 0);
    const extraPrice = Number(session.extra_price ?? 0);
    const roundCount = session.status === 'Waiting'
      ? 0
      : Math.max(Number(session.play_amount ?? 1), 1);
    const extraRoundCount = Math.max(roundCount - 1, 0);
    const extraTimeCount = Math.max(Number(session.extra_time_count || 0), 0);
    const sessionMainPrice = mainPrice;
    const extraRoundPrice = extraRoundCount * sessionMainPrice;
    const extraTimePrice = extraTimeCount * extraPrice;
    const userPaid = sessionMainPrice + extraRoundPrice + extraTimePrice;
    const systemPaid = Number(session.system_paid_amount ?? session.credits_used ?? 0);
    const totalPaid = Number(
      session.total_paid_amount ??
      session.total_price ??
      (userPaid + systemPaid)
    );

    return {
      ...session,
      mode: this.normalizePlayMode(session.mode),
      round_count: roundCount,
      extra_round_count: extraRoundCount,
      session_main_price: sessionMainPrice,
      extra_round_price: extraRoundPrice,
      extra_time_price: extraTimePrice,
      user_paid_amount: userPaid,
      system_paid_amount: systemPaid,
      total_paid_amount: totalPaid,
    };
  }

  static buildSessionRounds(session, history = []) {
    const roundHistory = Array.isArray(history) ? history : [];
    if (roundHistory.length > 0) {
      const groups = new Map();

      for (const entry of roundHistory) {
        const key = Number(entry.round_number ?? 0);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
      }

      return [...groups.entries()]
        .sort((left, right) => left[0] - right[0])
        .map(([roundNumber, entries]) => {
          const orderedEntries = [...entries].sort((left, right) => {
            const leftTime = new Date(left.created_at || 0).getTime();
            const rightTime = new Date(right.created_at || 0).getTime();
            if (leftTime !== rightTime) return leftTime - rightTime;
            return Number(left.history_id || 0) - Number(right.history_id || 0);
          });
          const first = orderedEntries[0] || null;
          const last = orderedEntries[orderedEntries.length - 1] || null;
          const playersMap = new Map();

          for (const entry of orderedEntries) {
            const sessionPlayerId = Number(entry.session_player_id || 0);
            if (!sessionPlayerId) continue;

            playersMap.set(sessionPlayerId, {
              session_player_id: sessionPlayerId,
              player_id: entry.player_id ?? null,
              nickname: entry.player_nickname ?? entry.player_username ?? null,
              username: entry.player_username ?? null,
              random_player_id: entry.random_player_id ?? null,
              user_id: entry.user_id ?? null,
              station_id: entry.station_id ?? null
            });
          }

          const snapshotPlayers = last?.snapshot_after?.players ?? first?.snapshot_before?.players ?? [];
          if (playersMap.size === 0 && Array.isArray(snapshotPlayers)) {
            for (const player of snapshotPlayers) {
              const key = player.session_player_id ?? player.player_id;
              if (key == null) continue;
              playersMap.set(key, {
                session_player_id: player.session_player_id ?? null,
                player_id: player.player_id ?? null,
                nickname: player.nickname ?? player.username ?? null,
                username: player.username ?? null,
                random_player_id: player.random_player_id ?? null,
                user_id: player.user_id ?? null,
                station_id: player.station_id ?? null
              });
            }
          }

          const seenEventKeys = new Set();
          const events = orderedEntries
            .filter((entry) => {
              const key = `${entry.event_type}|${entry.created_at}|${entry.status_before}|${entry.status_after}`;
              if (seenEventKeys.has(key)) return false;
              seenEventKeys.add(key);
              return true;
            })
            .map((entry) => ({
              history_id: entry.history_id ?? null,
              session_player_id: entry.session_player_id ?? null,
              player_id: entry.player_id ?? null,
              player_nickname: entry.player_nickname ?? null,
              event_type: entry.event_type ?? null,
              status_before: entry.status_before ?? null,
              status_after: entry.status_after ?? null,
              created_at: entry.created_at ?? null,
              snapshot_before: entry.snapshot_before ?? null,
              snapshot_after: entry.snapshot_after ?? null
            }));

          return {
            round_number: roundNumber,
            round_status: last?.status_after ?? session?.status ?? null,
            started_at: first?.created_at ?? null,
            ended_at: last?.created_at ?? null,
            status_before: first?.status_before ?? null,
            status_after: last?.status_after ?? null,
            before: first?.snapshot_before ?? null,
            after: last?.snapshot_after ?? null,
            player_count: playersMap.size,
            players: [...playersMap.values()],
            events
          };
        });
    }

    if (!session || typeof session !== 'object') return [];

    const roundCount = Math.max(Number(session.round_count ?? 0), 0);
    if (roundCount === 0) return [];

    const players = Array.isArray(session.players) ? session.players : [];
    const stationId = session.station_id ?? session.detail_station_id ?? null;
    const stationName = session.station_name ?? null;
    const playersSnapshot = players.map((player) => ({
      session_player_id: player.session_player_id ?? null,
      player_id: player.player_id ?? null,
      nickname: player.nickname ?? player.username ?? null,
      username: player.username ?? null,
      random_player_id: player.random_player_id ?? null,
      user_id: player.user_id ?? null,
      station_id: player.station_id ?? null
    }));

    return Array.from({ length: roundCount }, (_, index) => {
      const roundNumber = index + 1;
      const isLastRound = roundNumber === roundCount;
      const isFinishedSession = session.status === 'Finished' || session.status === 'Cancelled';

      return {
        round_number: roundNumber,
        round_status: isFinishedSession
          ? session.status
          : (isLastRound ? session.status : 'Completed'),
        station_id: stationId,
        station_name: stationName,
        player_count: playersSnapshot.length,
        players: playersSnapshot
      };
    });
  }

  static async enrichSession(session) {
    if (!session || typeof session !== 'object') return session;

    const normalized = this.normalizeSessionPricing(session);
    const [history, payments] = normalized.play_id
      ? await Promise.all([
          PlayModel.findRoundHistory(normalized.play_id),
          PlayModel.findSessionPayments(normalized.play_id)
        ])
      : [[], []];
    return {
      ...normalized,
      session_payments: payments,
      awaiting_payment: normalized.status === 'Paused'
        && history.some((entry) => entry.event_type === 'session_end_requested'),
      round_history: history.map((entry) => ({
        ...entry,
        snapshot_before: this.safeParseJson(entry.snapshot_before),
        snapshot_after: this.safeParseJson(entry.snapshot_after)
      })),
      rounds: this.buildSessionRounds(normalized, history)
    };
  }

  static async ensureZonePlayers(zoneId, stationId, maxPlayers = 2) {
    const count = Math.max(Number(maxPlayers) || 2, 1);
    const players = await PlayerModel.findByZone(zoneId);
    const randomPlayers = players.filter((player) => player.random_player_id != null || player.user_id == null);
    const availablePlayers = await this.getAvailableRandomPlayers(zoneId, stationId);

    if (availablePlayers.length >= count) return players;

    for (let index = availablePlayers.length + 1; index <= count; index += 1) {
      await PlayerModel.create({
        user_id: null,
        station_id: stationId ?? null,
        nickname: `Player ${randomPlayers.length + index}`,
        registered_by_zone: zoneId
      });
    }
    return PlayerModel.findByZone(zoneId);
  }

  static async getAvailableRandomPlayers(zoneId, stationId = null) {
    const players = await PlayerModel.findByZone(zoneId);
    const availablePlayers = [];

    for (const candidate of players) {
      const isRandomPlayer = candidate.random_player_id != null || candidate.user_id == null;
      if (!isRandomPlayer) continue;

      const candidateStationId = candidate.station_id == null ? null : Number(candidate.station_id);
      const matchesStation = stationId == null || candidateStationId === null || candidateStationId === Number(stationId);
      if (!matchesStation) continue;

      const activeSessions = await PlayModel.getPlayerActiveSessions(candidate.player_id);
      if (activeSessions.length === 0) availablePlayers.push(candidate);
    }

    return availablePlayers;
  }

  static async ensureUserPlayerForStation({ user_id, station_id, nickname = null }) {
    if (!user_id || !station_id) {
      throw new Error('User ID and station ID are required');
    }

    const existingPlayer = await PlayerModel.findByUserAndStation(user_id, station_id);
    if (existingPlayer) return existingPlayer;

    const playerId = await PlayerModel.create({
      user_id,
      station_id,
      nickname: nickname?.trim() || `Player ${Date.now().toString().slice(-4)}`
    });

    return await PlayerModel.findById(playerId);
  }

  static async resolveRandomPlayers(zoneId, stationId, maxPlayers) {
    const requested = Math.max(Number(maxPlayers) || 1, 1);
    await this.ensureZonePlayers(zoneId, stationId, requested);
    const availablePlayers = await this.getAvailableRandomPlayers(zoneId, stationId);

    if (availablePlayers.length === 0) throw new Error('No available players for this zone');
    return availablePlayers.sort(() => 0.5 - Math.random()).slice(0, Math.min(requested, availablePlayers.length));
  }

  static async getAllSessions() {
    const sessions = await this.hydrateSessions(await PlayModel.findAll());
    return Promise.all(sessions.map((session) => this.enrichSession(session)));
  }
  
  static async getSessionById(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    return this.enrichSession(await this.hydrateSessionPlayers(session));
  }

  static async getSessionsByPlayer(playerId) {
    const sessions = await this.hydrateSessions(await PlayModel.findByPlayer(playerId));
    return Promise.all(sessions.map((session) => this.enrichSession(session)));
  }

  static async getSessionsByStation(stationId) {
    const sessions = await this.hydrateSessions(await PlayModel.findByStation(stationId));
    return Promise.all(sessions.map((session) => this.enrichSession(session)));
  }

  static async getSessionsByZone(zoneId, requesterZoneId = null) {
    if (requesterZoneId && Number(zoneId) !== Number(requesterZoneId)) throw new Error('Access denied');
    const sessions = await this.hydrateSessions(await PlayModel.findByZone(zoneId));
    return Promise.all(sessions.map((session) => this.enrichSession(session)));
  }

  static async createSession(sessionData, requesterZoneId = null) {
    const detail = await GameDetailModel.getDetailWithAll(sessionData.detail_id);
    if (!detail) throw new Error('Game detail not found');
    if (requesterZoneId && Number(detail.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    if (sessionData.station_id && Number(sessionData.station_id) !== Number(detail.station_id)) {
      throw new Error('Selected station does not match the game detail');
    }

    if (detail.station_id !== null && detail.station_id !== undefined) {
      const activeSession = await PlayModel.findActiveByStation(detail.station_id);
      if (activeSession.length > 0) {
        throw new Error('This station already has an active session. Finish or cancel it before starting another session.');
      }
    }

    const configuredMaxPlayers = Number(detail.max_players || detail.maxPlayers || 1);
    const defaultPlayerCount = Number.isFinite(configuredMaxPlayers) && configuredMaxPlayers > 0 ? configuredMaxPlayers : 1;

    let playerIds = [];
    const requestedPlayerCount = Math.max(Number(sessionData.player_count || defaultPlayerCount || 1), 1);

    if (sessionData.player_ids && Array.isArray(sessionData.player_ids) && sessionData.player_ids.length > 0) {
      playerIds = sessionData.player_ids.slice();
    } else if (sessionData.player_id) {
      playerIds = [sessionData.player_id];
    } else if (sessionData.assign_random_player !== false) {
      const nicknameList = Array.from({ length: requestedPlayerCount }, (_, index) => {
        const rawName = Array.isArray(sessionData.player_nicknames)
          ? sessionData.player_nicknames[index]
          : '';
        const trimmed = String(rawName || '').trim();
        return trimmed || `Player ${index + 1}`;
      });

      const unfinishedPlayers = await PlayModel.findUnfinishedPlayerNamesByZone(detail.zone_id);
      const unfinishedNames = new Map(
        unfinishedPlayers.map((player) => [String(player.player_name || '').toLowerCase(), player])
      );
      const requestedNames = new Set();
      for (const nickname of nicknameList) {
        const normalizedName = nickname.toLowerCase();
        if (requestedNames.has(normalizedName)) {
          throw new Error(`Player name "${nickname}" is duplicated in this session`);
        }
        requestedNames.add(normalizedName);
        const existingPlayer = unfinishedNames.get(normalizedName);
        if (existingPlayer) {
          throw new Error(`${existingPlayer.display_name || nickname} is already in unfinished session #${existingPlayer.play_id}`);
        }
      }

      if (nicknameList.length > 0) {
        for (const nickname of nicknameList) {
          const playerId = await PlayerModel.create({
            user_id: null,
            station_id: detail.station_id ?? null,
            nickname,
            registered_by_zone: detail.zone_id
          });
          playerIds.push(playerId);
        }
      } else {
        const randomPlayers = await this.resolveRandomPlayers(detail.zone_id, detail.station_id, requestedPlayerCount);
        playerIds = randomPlayers.map(p => p.player_id);
      }
    }

    for (const pid of playerIds) {
      const activeSessions = await PlayModel.getPlayerActiveSessions(pid);
      if (activeSessions.length > 0) {
        const player = await PlayerModel.findById(pid);
        const playerName = player?.nickname || player?.username || `Player ${pid}`;
        throw new Error(`${playerName} is already in unfinished session #${activeSessions[0].play_id}`);
      }
    }

    const playerMaterialIds = await resolvePlayerMaterials(
      detail.station_id,
      playerIds,
      sessionData.player_material_ids
    );

    if (detail.station_id !== null && detail.station_id !== undefined) {
      for (const pid of playerIds) {
        const player = await PlayerModel.findById(pid);
        const isRandomPlayer = player && (player.random_player_id != null || player.user_id == null);
        const isAlreadyAssigned = player?.station_id != null && Number(player.station_id) === Number(detail.station_id);
        if (isRandomPlayer && !isAlreadyAssigned) {
          await PlayerModel.update(pid, { station_id: detail.station_id });
        }
      }
    }

    const mode = this.normalizePlayMode(sessionData.mode);
    const paymentTiming = String(sessionData.payment_timing || 'After Game');
    if (!['Before Game', 'After Game'].includes(paymentTiming)) {
      throw new Error('Payment timing must be Before Game or After Game');
    }
    const playId = await PlayModel.create({ detail_id: detail.detail_id, mode });
    if (playerIds.length > 0) await PlayModel.addPlayersToSession(playId, playerIds, playerMaterialIds);

    if (paymentTiming === 'Before Game') {
      const plannedRounds = Number(sessionData.planned_rounds);
      const roundPrice = Number(detail.main_price || 0);
      const method = String(sessionData.payment_method || '');
      if (playerIds.length === 0) throw new Error('Before Game payment requires assigned players');
      if (!Number.isInteger(plannedRounds) || plannedRounds < 1) throw new Error('Planned rounds must be a whole number greater than zero');
      if (!Number.isFinite(roundPrice) || roundPrice <= 0) throw new Error('A valid round price is required for Before Game payment');
      if (!['Cash', 'Mobile Banking'].includes(method)) throw new Error('Valid payment method is required for Before Game payment');

      const amountPerPlayer = roundPrice * plannedRounds;
      const sessionPlayers = await PlayModel.findSessionPlayers(playId);
      for (const player of sessionPlayers) {
        for (let roundNumber = 1; roundNumber <= plannedRounds; roundNumber += 1) {
          await PlayModel.createSessionPayment(playId, {
            session_player_id: player.session_player_id,
            round_number: roundNumber,
            amount: roundPrice,
            payment_method: method,
            payment_provider: sessionData.payment_provider,
            transaction_reference: sessionData.transaction_reference,
            sender_name: sessionData.sender_name,
            payment_timing: paymentTiming,
            notes: sessionData.notes
          });
        }
      }
      sessionData.prepaid_amount = amountPerPlayer * playerIds.length;
    }

    const assignedPlayers = await Promise.all(
      playerIds.map(async (playerId) => {
        const player = await PlayerModel.findById(playerId);
        return { player_id: playerId, nickname: player?.nickname || null };
      })
    );

    const session = await PlayModel.findById(playId);
    const normalized = this.normalizeSessionPricing(session);
    return {
      ...normalized,
      assigned_player_ids: playerIds,
      assigned_players: assignedPlayers,
      player_count: playerIds.length,
      mode,
      invite_station: detail.station_name ? { station_id: detail.station_id, station_name: detail.station_name, qr_code: `STATION-${detail.station_id}` } : null
    };
  }

  static async startSession(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');

    if (session.status === 'Paused') {
      await this.ensureNotAwaitingPayment(session);
      const beforeSession = await PlayModel.findById(id);
      await PlayModel.resumeSession(id);
      const afterSession = await PlayModel.findById(id);
      await this.recordSessionTransition(id, 'resumed', beforeSession, afterSession);
      return this.returnEnrichedSession(id);
    }

    if (session.status !== 'Waiting') throw new Error('Session cannot be started');

    const detail = await GameDetailModel.findById(session.detail_id);
    if (!detail) throw new Error('Game detail not found');

    const zoneId = session.zone_id;
    const systemFee = await CreditService.getRequiredConfiguredCostAmount('per_session', null, zoneId, 'zone_credit');

    if (systemFee > 0) {
      const balance = await CreditService.getZoneCreditBalance(zoneId);
      if (balance < systemFee) throw new Error('Insufficient zone credit for the first round');

      await CreditService.deductZoneCredit(zoneId, systemFee);
      await TransactionService.createTransaction({
        zone_id: zoneId, play_id: id, transaction_type: 'Play', credit_change: -systemFee, created_by: 1
      });
    }

    const beforeSession = await PlayModel.findById(id);
    await PlayModel.startSession(id, systemFee);
    const afterSession = await PlayModel.findById(id);
    await this.recordSessionTransition(id, 'round_started', beforeSession, afterSession, 1);
    return this.normalizeSessionPricing(await PlayModel.findById(id));
  }

  // NEW: Handles "Next Round" / Extra Time
  static async recordRoundResults(id, results = [], requesterZoneId = null) {
    if (!Array.isArray(results) || results.length === 0) return [];

    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');

    const sessionPlayers = await PlayModel.findSessionPlayers(id);
    const playerIds = new Set(sessionPlayers.map((player) => Number(player.session_player_id)));
    const roundNumber = Math.max(Number(session.play_amount || 0), 1);
    const allowedResults = new Set(['Win', 'Lose', 'Draw']);
    const normalizedResults = results
      .filter((entry) => entry && entry.result)
      .map((entry) => ({
        session_player_id: Number(entry.session_player_id),
        round_number: Number(entry.round_number || roundNumber),
        result: String(entry.result),
        score: entry.score === '' || entry.score == null ? null : Number(entry.score),
        prize_amount: entry.prize_amount === '' || entry.prize_amount == null ? 0 : Number(entry.prize_amount),
        result_note: entry.result_note == null ? null : String(entry.result_note).trim().slice(0, 255)
      }));

    for (const result of normalizedResults) {
      if (!playerIds.has(result.session_player_id)) throw new Error('Result player does not belong to this session');
      if (result.round_number !== roundNumber) throw new Error('Results must belong to the completed round');
      if (!allowedResults.has(result.result)) throw new Error('Result must be Win, Lose, or Draw');
      if (!Number.isFinite(result.score ?? 0) || !Number.isFinite(result.prize_amount)) throw new Error('Score and prize amount must be numeric');
    }

    return PlayModel.addRoundResults(id, normalizedResults);
  }

  static async continueSession(id, requesterZoneId = null, roundResults = [], options = {}) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await this.ensureNotAwaitingPayment(session);

    if (session.status !== 'Playing' && session.status !== 'Paused') {
      throw new Error('Session must be active or paused to continue to the next round');
    }

    const detail = await GameDetailModel.findById(session.detail_id);
    if (!detail) throw new Error('Game detail not found');

    const extraTimeMinutes = Number(detail.extra_time_minutes || detail.duration_minutes || 0);
    const mainDurationSeconds = (Number(detail.duration_minutes || 0) * 60)
      + (Number(session.extra_time_count || 0) * extraTimeMinutes * 60);
    let roundHasFinished = Number(session.elapsed_seconds || 0) >= mainDurationSeconds;

    if (this.normalizePlayMode(session.mode) === 'flexible') {
      const sessionPlayers = await PlayModel.findSessionPlayers(id);
      const endTime = session.status === 'Paused' && session.paused_at
        ? new Date(session.paused_at).getTime()
        : Date.now();
      const playerElapsedTimes = sessionPlayers
        .map((player) => {
          const joinedAt = new Date(player.joined_at).getTime();
          if (!Number.isFinite(joinedAt)) return null;
          return Math.max(0, Math.floor((endTime - joinedAt) / 1000));
        })
        .filter((elapsed) => elapsed !== null);

      if (playerElapsedTimes.length > 0) {
        roundHasFinished = playerElapsedTimes.every((elapsed) => elapsed >= mainDurationSeconds);
      }

      if (!roundHasFinished && sessionPlayers.length > 0 && options.allowEarlyFlexibleAdvance === true) {
        const roundNumber = Math.max(Number(session.play_amount || 0), 1);
        const roundHistory = await PlayModel.findRoundHistory(id);
        roundHasFinished = roundHistory.some((entry) => (
          Number(entry.round_number) === roundNumber
          && entry.event_type === 'player_left'
        ));
      }
    }

    if (!roundHasFinished) {
      throw new Error('The current round must finish before starting the next round');
    }

    await this.recordRoundResults(id, roundResults, requesterZoneId);

    const zoneId = session.zone_id;
    const systemFee = await CreditService.getRequiredConfiguredCostAmount('per_round', null, zoneId, ['per_session', 'zone_credit']);
    if (systemFee > 0) {
      const balance = await CreditService.getZoneCreditBalance(zoneId);
      if (balance < systemFee) throw new Error('Insufficient zone credit for extra time');

      await CreditService.deductZoneCredit(zoneId, systemFee);
      await TransactionService.createTransaction({
        zone_id: zoneId, play_id: id, transaction_type: 'Play', credit_change: -systemFee, created_by: 1
      });
    }

    const newPlayAmount = Number(session.play_amount || 0) + 1;
    const newCreditsUsed = Number(session.credits_used || 0) + systemFee;

    const beforeSession = await PlayModel.findById(id);
    await PlayModel.continueSession(id, newPlayAmount, newCreditsUsed);
    const afterSession = await PlayModel.findById(id);
    await this.recordSessionTransition(id, 'round_started', beforeSession, afterSession, newPlayAmount);
    return this.returnEnrichedSession(id);
  }

  static async addExtraTime(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await this.ensureNotAwaitingPayment(session);
    const status = String(session.status || '').toLowerCase();
    if (!['waiting', 'playing', 'paused'].includes(status)) {
      throw new Error('Session must be waiting, active or paused to add extra time');
    }

    const beforeSession = await PlayModel.findById(id);
    if (status === 'paused') {
      await PlayModel.finalizePause(id);
    }
    await PlayModel.addExtraTime(id);
    const afterSession = await PlayModel.findById(id);
    const currentRound = Math.max(Number(afterSession?.play_amount ?? session.play_amount ?? 1), 1);
    await this.recordSessionTransition(id, 'extra_time_added', beforeSession, afterSession, currentRound);
    return this.returnEnrichedSession(id);
  }

  static async addPlayerToSession(id, playerId, requesterZoneId = null, materialId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await this.ensureNotAwaitingPayment(session);
    const mode = this.normalizePlayMode(session.mode);
    const allowedStatuses = mode === 'flexible' ? ['Waiting', 'Playing'] : ['Waiting'];
    if (!allowedStatuses.includes(session.status)) {
      throw new Error(mode === 'flexible'
        ? 'Players can only be added while a flexible session is waiting or playing'
        : 'Players can only be added to a waiting session');
    }

    const resolvedPlayerId = Number(playerId);
    if (!Number.isFinite(resolvedPlayerId) || resolvedPlayerId <= 0) {
      throw new Error('Player ID is required');
    }

    const player = await PlayerModel.findById(resolvedPlayerId);
    if (!player) throw new Error('Player not found');

    const activeSessions = await PlayModel.getPlayerActiveSessions(resolvedPlayerId);
    const currentSessionIds = String(session.player_ids || '')
      .split(',')
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isFinite(value) && value > 0);

    if (currentSessionIds.includes(resolvedPlayerId)) {
      throw new Error('Player is already in this session');
    }

    const sessionStationId = Number(session.station_id || session.detail_station_id || 0) || null;
    if (sessionStationId && player.station_id != null && Number(player.station_id) !== sessionStationId) {
      await PlayerModel.update(resolvedPlayerId, { station_id: sessionStationId });
    } else if (sessionStationId && player.station_id == null) {
      await PlayerModel.update(resolvedPlayerId, { station_id: sessionStationId });
    }

    const alreadyAssigned = activeSessions.some((active) => Number(active.play_id) !== Number(id));
    if (alreadyAssigned) {
      throw new Error('Player is already in an active session');
    }

    const materialIds = await resolvePlayerMaterials(
      sessionStationId,
      [resolvedPlayerId],
      [materialId]
    );
    await PlayModel.addPlayersToSession(id, [resolvedPlayerId], materialIds);
    if (mode === 'flexible' && session.status === 'Playing') {
      const currentPlayers = await PlayModel.findSessionPlayers(id);
      const addedPlayer = currentPlayers.find((entry) => Number(entry.player_id) === resolvedPlayerId);
      if (addedPlayer) {
        await PlayModel.addRoundHistory({
          play_id: id,
          session_player_id: addedPlayer.session_player_id,
          round_number: Math.max(Number(session.play_amount || 0), 1),
          event_type: 'player_joined',
          status_before: session.status,
          status_after: session.status
        });
      }
    }
    return this.returnEnrichedSession(id);
  }

  static async pauseSession(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await this.ensureNotAwaitingPayment(session);

    const alreadyPaused = session.status === 'Paused' || Boolean(session.paused_at);
    if (alreadyPaused) return this.returnEnrichedSession(id);
    if (session.status !== 'Playing') throw new Error('Session cannot be paused');

    const beforeSession = await PlayModel.findById(id);
    await PlayModel.pauseSession(id);
    const afterSession = await PlayModel.findById(id);
    await this.recordSessionTransition(id, 'paused', beforeSession, afterSession);
    return this.returnEnrichedSession(id);
  }

  static async resumeSession(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await this.ensureNotAwaitingPayment(session);

    const isPaused = session.status === 'Paused' || Boolean(session.paused_at);
    if (!isPaused && session.status !== 'Playing') {
      throw new Error('Session cannot be continued');
    }

    const beforeSession = await PlayModel.findById(id);
    await PlayModel.resumeSession(id);
    const afterSession = await PlayModel.findById(id);
    await this.recordSessionTransition(id, 'resumed', beforeSession, afterSession);
    return this.returnEnrichedSession(id);
  }

  static async ensureNotAwaitingPayment(session) {
    if (
      session?.status === 'Paused'
      && await PlayModel.hasSessionEndRequest(session.play_id)
    ) {
      throw new Error('Session is awaiting payment and cannot be changed');
    }
  }

  static async requestEndSession(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    if (!['Playing', 'Paused'].includes(session.status)) {
      throw new Error('Only an active session can be ended');
    }
    if (session.status === 'Paused' && await PlayModel.hasSessionEndRequest(id)) {
      return this.returnEnrichedSession(id);
    }

    const beforeSession = await PlayModel.findById(id);
    if (session.status === 'Playing') {
      await PlayModel.pauseSession(id);
      const pausedSession = await PlayModel.findById(id);
      await this.recordSessionTransition(id, 'paused', beforeSession, pausedSession);
    }
    const pausedSession = await PlayModel.findById(id);
    await this.recordSessionTransition(id, 'session_end_requested', pausedSession, pausedSession);
    return this.returnEnrichedSession(id);
  }

  static async hasUnpaidPlayerRounds(id, session) {
    const [history, payments] = await Promise.all([
      PlayModel.findRoundHistory(id),
      PlayModel.findSessionPayments(id)
    ]);
    const paidPayments = payments.filter((payment) => payment.payment_status === 'Paid');
    if (paidPayments.some((payment) => payment.round_number == null && payment.session_player_id == null)) {
      return false;
    }

    const expectedRounds = new Set(
      history
        .filter((entry) => Number(entry.round_number) > 0 && entry.session_player_id != null)
        .map((entry) => `${entry.session_player_id}:${entry.round_number}`)
    );
    if (expectedRounds.size === 0) {
      const players = await PlayModel.findSessionPlayers(id, true);
      const roundCount = Math.max(Number(session.play_amount || 0), 0);
      for (const player of players) {
        const playedRounds = this.normalizePlayMode(session.mode) === 'flexible'
          ? await PlayModel.findPlayerPlayedRounds(id, player.session_player_id)
          : Array.from({ length: roundCount }, (_, index) => index + 1);
        for (const round of playedRounds) {
          expectedRounds.add(`${player.session_player_id}:${round}`);
        }
      }
      if (expectedRounds.size === 0) return roundCount > 0 && players.length === 0;
    }

    const paidRounds = new Set(
      paidPayments
        .filter((payment) => payment.session_player_id != null && payment.round_number != null)
        .map((payment) => `${payment.session_player_id}:${payment.round_number}`)
    );
    return [...expectedRounds].some((round) => !paidRounds.has(round));
  }

  static async endSession(id, winAmount = 0, requesterZoneId = null, payment = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');

    if (session.status === 'Finished' || session.status === 'Cancelled') throw new Error('Session already finished');
    if (requesterZoneId) {
      const existingPayments = await PlayModel.findSessionPayments(id);
      const hasBeforeGamePayment = existingPayments.some((entry) =>
        entry.payment_status === 'Paid' && entry.payment_timing === 'Before Game'
      );
      const awaitingPayment = session.status === 'Paused' && await PlayModel.hasSessionEndRequest(id);
      const hasUnpaidRounds = awaitingPayment ? await this.hasUnpaidPlayerRounds(id, session) : true;
      if (awaitingPayment && hasUnpaidRounds) {
        throw new Error('Pay all unpaid player-rounds before ending the session');
      }
      if (!awaitingPayment && !hasBeforeGamePayment) {
        const amount = Number(payment?.amount);
        const method = String(payment?.payment_method || '');
        if (!Number.isFinite(amount) || amount <= 0) throw new Error('Payment amount is required');
        if (!['Cash', 'Mobile Banking'].includes(method)) throw new Error('Valid payment method is required');
        await PlayModel.createSessionPayment(id, {
          ...payment,
          amount,
          payment_method: method,
          payment_timing: payment.payment_timing || 'After Game'
        });
      }
    }
    if (session.status === 'Paused') await PlayModel.finalizePause(id);

    const beforeSession = await PlayModel.findById(id);
    await PlayModel.endSession(id);

    // Handle Winnings/Bonus without breaking the schema
    if (winAmount > 0) {
      await CreditService.addZoneCredit(session.zone_id, null, winAmount);
      await TransactionService.createTransaction({
        zone_id: session.zone_id, play_id: id, transaction_type: 'Bonus', credit_change: winAmount, created_by: 1
      });
    }

    const afterSession = await PlayModel.findById(id);
    await this.recordSessionTransition(id, 'session_ended', beforeSession, afterSession);
    return this.returnEnrichedSession(id);
  }

  static async addPayment(id, payment = {}, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    if (String(session.status || '').toLowerCase() === 'cancelled') throw new Error('Cancelled sessions cannot be paid');
    if (String(session.status || '').toLowerCase() === 'waiting') throw new Error('Waiting sessions have no completed rounds to pay');

    const amount = Number(payment.amount);
    const method = String(payment.payment_method || '');
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Payment amount is required');
    if (!['Cash', 'Mobile Banking'].includes(method)) throw new Error('Valid payment method is required');

    await PlayModel.createPaymentIfUnpaid(id, { ...payment, amount, payment_method: method, payment_timing: payment.payment_timing || 'After Game' });
    return this.returnEnrichedSession(id);
  }

  static async payPlayerRounds(id, playerId, roundNumbers = [], payment = {}, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    if (String(session.status || '').toLowerCase() === 'cancelled') throw new Error('Cancelled sessions cannot be paid');

    const sessionPlayers = await PlayModel.findSessionPlayers(id, true);
    const sessionPlayer = sessionPlayers.find((entry) => Number(entry.player_id) === Number(playerId));
    if (!sessionPlayer) throw new Error('Player does not belong to this session');

    const requestedRounds = [...new Set((Array.isArray(roundNumbers) ? roundNumbers : []).map(Number))]
      .filter((round) => Number.isInteger(round) && round > 0 && round <= Math.max(Number(session.play_amount || 0), 1));
    const playedRounds = this.normalizePlayMode(session.mode) === 'flexible'
      ? new Set(await PlayModel.findPlayerPlayedRounds(id, sessionPlayer.session_player_id))
      : null;
    const rounds = playedRounds
      ? requestedRounds.filter((round) => playedRounds.has(round))
      : requestedRounds;
    if (rounds.length === 0) throw new Error('At least one round is required');

    const existing = await PlayModel.findPlayerRoundPayments(id, sessionPlayer.session_player_id);
    const paidRounds = new Set(existing.map((entry) => Number(entry.round_number)).filter(Boolean));
    const unpaidRounds = rounds.filter((round) => !paidRounds.has(round));
    if (unpaidRounds.length === 0) throw new Error('Selected rounds are already paid');

    const method = String(payment.payment_method || '');
    if (!['Cash', 'Mobile Banking'].includes(method)) throw new Error('Valid payment method is required');
    const defaultRoundPrice = Number(session.main_price || 0);
    const extraTimeFee = Math.max(Number(session.extra_time_count || 0), 0) * Number(session.extra_price || 0);
    const attendedAmount = (defaultRoundPrice * unpaidRounds.length) + extraTimeFee;
    const requestedAmount = payment.amount == null || payment.amount === ''
      ? attendedAmount
      : Number(payment.amount);
    const totalAmount = this.normalizePlayMode(session.mode) === 'flexible'
      ? Math.min(requestedAmount, attendedAmount)
      : requestedAmount;
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) throw new Error('Payment amount is required');

    const amountPerRound = totalAmount / unpaidRounds.length;
    for (const roundNumber of unpaidRounds) {
      await PlayModel.createSessionPayment(id, {
        ...payment,
        amount: amountPerRound,
        payment_method: method,
        payment_timing: payment.payment_timing || 'After Game',
        session_player_id: sessionPlayer.session_player_id,
        round_number: roundNumber
      });
    }
    return this.returnEnrichedSession(id);
  }

  static async leavePlayerFromSession(id, playerId, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await this.ensureNotAwaitingPayment(session);
    if (this.normalizePlayMode(session.mode) !== 'flexible') {
      throw new Error('Players can only leave flexible sessions');
    }
    if (!['Playing', 'Paused'].includes(session.status)) {
      throw new Error('Player can only leave an active flexible session');
    }

    const resolvedPlayerId = Number(playerId);
    const sessionPlayers = await PlayModel.findSessionPlayers(id);
    const sessionPlayer = sessionPlayers.find((entry) => Number(entry.player_id) === resolvedPlayerId);
    if (!sessionPlayer) throw new Error('Player does not belong to this session');

    const endTime = session.status === 'Paused' && session.paused_at
      ? new Date(session.paused_at).getTime()
      : Date.now();
    const joinedAt = new Date(sessionPlayer.joined_at).getTime();
    const durationSeconds = (Number(session.duration_minutes || 0) * 60)
      + (Number(session.extra_time_count || 0) * Number(session.extra_time_minutes || session.duration_minutes || 0) * 60);
    if (!Number.isFinite(joinedAt) || endTime - joinedAt < durationSeconds * 1000) {
      throw new Error('Player time has not ended yet');
    }

    await PlayModel.addRoundHistory({
      play_id: id,
      session_player_id: sessionPlayer.session_player_id,
      round_number: Math.max(Number(session.play_amount || 0), 1),
      event_type: 'player_left',
      status_before: session.status,
      status_after: session.status
    });
    await PlayModel.leavePlayerFromSession(id, resolvedPlayerId);
    return this.returnEnrichedSession(id);
  }

  static async cancelSession(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await this.ensureNotAwaitingPayment(session);
    if (session.status === 'Finished' || session.status === 'Cancelled') throw new Error('Session already finished');
    if (session.status === 'Paused') await PlayModel.finalizePause(id);
    const beforeSession = await PlayModel.findById(id);
    await PlayModel.cancelSession(id);
    const afterSession = await PlayModel.findById(id);
    await this.recordSessionTransition(id, 'session_cancelled', beforeSession, afterSession);
    return this.returnEnrichedSession(id);
  }

  static async deleteSession(id, requesterZoneId = null) {
    const session = await PlayModel.findById(id);
    if (!session) throw new Error('Play session not found');
    if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    await PlayModel.deleteSession(id);
    return { message: 'Session deleted successfully' };
  }

  static async deleteSessions(ids = [], requesterZoneId = null) {
    if (!Array.isArray(ids) || ids.length === 0) return { deleted: 0 };
    for (const id of ids) {
      await this.deleteSession(id, requesterZoneId);
    }
    return { deleted: ids.length };
  }

  static async getSessionDetails(id, requesterZoneId = null) { return this.getSessionById(id, requesterZoneId); }
  static async getActiveSessions() { return this.hydrateSessions(await PlayModel.getActiveSessions()); }
  static async getSessionStats(zoneId = null) { return await PlayModel.getSessionStats(zoneId); }

  static async cleanupExpiredSessions(days = 3) {
    const retentionDays = Math.max(Number(days) || 3, 1);
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    return PlayModel.deleteSessionsOlderThan(cutoffDate);
  }
}

module.exports = PlayService;
