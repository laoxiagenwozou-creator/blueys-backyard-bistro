(function (root) {
  'use strict';

  const STORAGE_KEY = 'bluey-bistro-v1';
  const SCHEMA_VERSION = 1;

  function getCatalog() {
    if (root.BlueyCatalog) return root.BlueyCatalog;
    if (typeof require === 'function') {
      try {
        return require('./catalog.js');
      } catch (_e) {
        return null;
      }
    }
    return null;
  }

  function getTodayKey(nowDate) {
    const d = nowDate instanceof Date ? nowDate : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createDefaultProfile(nowDate) {
    return {
      version: SCHEMA_VERSION,
      mode: 'l1',
      activeScene: 'bbq',
      bgmEnabled: true,
      voiceEnabled: true,
      dollarbucks: 0,
      totalOrdersCompleted: 0,
      unlockedIds: ['hat_classic'],
      equippedHat: 'hat_classic',
      activeStickers: [],
      daily: {
        date: getTodayKey(nowDate),
        ordersCompleted: 0,
        accurateCounts: 0,
        wordsHeard: [],
        scenesPlayed: [],
      },
    };
  }

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function validateProfileData(raw) {
    if (!isPlainObject(raw)) {
      return { ok: false, error: 'Profile must be a JSON object' };
    }
    if (raw.version !== SCHEMA_VERSION) {
      return { ok: false, error: `Unsupported profile version: ${raw.version}` };
    }
    const validModes = ['l1', 'l2', 'free'];
    if (!validModes.includes(raw.mode)) {
      return { ok: false, error: `Invalid mode: ${raw.mode}` };
    }
    const validScenes = ['bbq', 'pavlova', 'fancy', 'takeaway'];
    if (!validScenes.includes(raw.activeScene)) {
      return { ok: false, error: `Invalid activeScene: ${raw.activeScene}` };
    }
    if (typeof raw.dollarbucks !== 'number' || !Number.isFinite(raw.dollarbucks) || raw.dollarbucks < 0) {
      return { ok: false, error: 'Invalid dollarbucks value' };
    }
    if (
      typeof raw.totalOrdersCompleted !== 'number' ||
      !Number.isFinite(raw.totalOrdersCompleted) ||
      raw.totalOrdersCompleted < 0
    ) {
      return { ok: false, error: 'Invalid totalOrdersCompleted value' };
    }
    if (!Array.isArray(raw.unlockedIds) || !raw.unlockedIds.every((id) => typeof id === 'string')) {
      return { ok: false, error: 'Invalid unlockedIds array' };
    }
    if (typeof raw.equippedHat !== 'string') {
      return { ok: false, error: 'Invalid equippedHat' };
    }
    if (!Array.isArray(raw.activeStickers) || !raw.activeStickers.every((id) => typeof id === 'string')) {
      return { ok: false, error: 'Invalid activeStickers array' };
    }
    if (!isPlainObject(raw.daily)) {
      return { ok: false, error: 'Invalid daily stats object' };
    }
    if (typeof raw.daily.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.daily.date)) {
      return { ok: false, error: 'Invalid daily.date format' };
    }
    if (
      typeof raw.daily.ordersCompleted !== 'number' ||
      !Number.isFinite(raw.daily.ordersCompleted) ||
      raw.daily.ordersCompleted < 0
    ) {
      return { ok: false, error: 'Invalid daily.ordersCompleted' };
    }
    if (
      typeof raw.daily.accurateCounts !== 'number' ||
      !Number.isFinite(raw.daily.accurateCounts) ||
      raw.daily.accurateCounts < 0
    ) {
      return { ok: false, error: 'Invalid daily.accurateCounts' };
    }
    if (!Array.isArray(raw.daily.wordsHeard) || !raw.daily.wordsHeard.every((w) => typeof w === 'string')) {
      return { ok: false, error: 'Invalid daily.wordsHeard' };
    }
    if (
      raw.daily.scenesPlayed !== undefined &&
      (!Array.isArray(raw.daily.scenesPlayed) || !raw.daily.scenesPlayed.every((s) => typeof s === 'string'))
    ) {
      return { ok: false, error: 'Invalid daily.scenesPlayed' };
    }

    return { ok: true };
  }

  function cloneProfile(profile) {
    return JSON.parse(JSON.stringify(profile));
  }

  function normalizeProfile(raw, nowDate) {
    const base = createDefaultProfile(nowDate);
    const merged = {
      ...base,
      ...raw,
      bgmEnabled: raw.bgmEnabled !== undefined ? Boolean(raw.bgmEnabled) : true,
      voiceEnabled: raw.voiceEnabled !== undefined ? Boolean(raw.voiceEnabled) : true,
      dollarbucks: Math.max(0, Math.floor(raw.dollarbucks || 0)),
      totalOrdersCompleted: Math.max(0, Math.floor(raw.totalOrdersCompleted || 0)),
      unlockedIds: Array.from(new Set(['hat_classic', ...(raw.unlockedIds || [])])),
      activeStickers: Array.from(new Set(raw.activeStickers || [])),
      daily: {
        date: raw.daily?.date || getTodayKey(nowDate),
        ordersCompleted: Math.max(0, Math.floor(raw.daily?.ordersCompleted || 0)),
        accurateCounts: Math.max(0, Math.floor(raw.daily?.accurateCounts || 0)),
        wordsHeard: Array.from(new Set(raw.daily?.wordsHeard || [])),
        scenesPlayed: Array.from(new Set(raw.daily?.scenesPlayed || [])),
      },
    };
    if (!merged.unlockedIds.includes(merged.equippedHat)) {
      merged.equippedHat = 'hat_classic';
    }
    return merged;
  }

  function createMemoryStorage() {
    const map = new Map();
    return {
      getItem(k) {
        return map.has(k) ? map.get(k) : null;
      },
      setItem(k, v) {
        map.set(k, String(v));
      },
      removeItem(k) {
        map.delete(k);
      },
    };
  }

  function createProfileStore(options) {
    const opts = options || {};
    const storage =
      opts.storage ||
      (typeof root.localStorage !== 'undefined' ? root.localStorage : createMemoryStorage());
    const nowFn = typeof opts.now === 'function' ? opts.now : () => new Date();

    let state = load();

    function ensureToday(profile) {
      const today = getTodayKey(nowFn());
      if (profile.daily.date !== today) {
        profile.daily = {
          date: today,
          ordersCompleted: 0,
          accurateCounts: 0,
          wordsHeard: [],
          scenesPlayed: [],
        };
      }
      return profile;
    }

    function save() {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      } catch (_e) {
        return false;
      }
    }

    function load() {
      try {
        const rawStr = storage.getItem(STORAGE_KEY);
        if (!rawStr) {
          return createDefaultProfile(nowFn());
        }
        const parsed = JSON.parse(rawStr);
        const check = validateProfileData(parsed);
        if (!check.ok) {
          return createDefaultProfile(nowFn());
        }
        return ensureToday(normalizeProfile(parsed, nowFn()));
      } catch (_e) {
        return createDefaultProfile(nowFn());
      }
    }

    function getState() {
      ensureToday(state);
      return cloneProfile(state);
    }

    function setMode(modeId) {
      if (!['l1', 'l2', 'free'].includes(modeId)) return false;
      state.mode = modeId;
      save();
      return true;
    }

    function setActiveScene(sceneId) {
      if (!['bbq', 'pavlova', 'fancy', 'takeaway'].includes(sceneId)) return false;
      state.activeScene = sceneId;
      ensureToday(state);
      if (!state.daily.scenesPlayed.includes(sceneId)) {
        state.daily.scenesPlayed.push(sceneId);
      }
      save();
      return true;
    }

    function setAudioSettings(partial) {
      if (partial && typeof partial.bgmEnabled === 'boolean') {
        state.bgmEnabled = partial.bgmEnabled;
      }
      if (partial && typeof partial.voiceEnabled === 'boolean') {
        state.voiceEnabled = partial.voiceEnabled;
      }
      save();
      return getState();
    }

    function recordWordHeard(word) {
      if (!word || typeof word !== 'string') return;
      ensureToday(state);
      const cleaned = word.trim().toLowerCase();
      if (cleaned && !state.daily.wordsHeard.includes(cleaned)) {
        state.daily.wordsHeard.push(cleaned);
        save();
      }
    }

    function recordWordsHeard(words) {
      if (!Array.isArray(words)) return;
      ensureToday(state);
      let changed = false;
      for (const word of words) {
        if (typeof word === 'string') {
          const cleaned = word.trim().toLowerCase();
          if (cleaned && !state.daily.wordsHeard.includes(cleaned)) {
            state.daily.wordsHeard.push(cleaned);
            changed = true;
          }
        }
      }
      if (changed) save();
    }

    function recordAccurateCount(delta) {
      ensureToday(state);
      const step = typeof delta === 'number' && delta > 0 ? Math.floor(delta) : 1;
      state.daily.accurateCounts += step;
      save();
    }

    function awardOrderCompletion(rewardInfo) {
      ensureToday(state);
      const coins = Math.max(0, Math.floor((rewardInfo && rewardInfo.dollarbucks) || 0));
      const countOrders = rewardInfo && rewardInfo.countAsOrder === false ? false : true;
      state.dollarbucks += coins;
      if (countOrders) {
        state.totalOrdersCompleted += 1;
        state.daily.ordersCompleted += 1;
      }
      if (rewardInfo && rewardInfo.sceneId && !state.daily.scenesPlayed.includes(rewardInfo.sceneId)) {
        state.daily.scenesPlayed.push(rewardInfo.sceneId);
      }
      if (rewardInfo && Array.isArray(rewardInfo.words)) {
        for (const w of rewardInfo.words) {
          if (typeof w === 'string') {
            const c = w.trim().toLowerCase();
            if (c && !state.daily.wordsHeard.includes(c)) {
              state.daily.wordsHeard.push(c);
            }
          }
        }
      }
      save();
      return {
        dollarbucksEarned: coins,
        totalDollarbucks: state.dollarbucks,
        ordersCompletedToday: state.daily.ordersCompleted,
      };
    }

    function unlockItem(itemId) {
      const catalog = getCatalog();
      const item = catalog ? catalog.UNLOCKABLES.find((u) => u.id === itemId) : null;
      if (!item) {
        return { ok: false, reason: 'not_found' };
      }
      if (state.unlockedIds.includes(itemId)) {
        return { ok: true, alreadyUnlocked: true, item };
      }
      if (state.dollarbucks < item.cost) {
        return { ok: false, reason: 'insufficient_dollarbucks', needed: item.cost - state.dollarbucks };
      }
      state.dollarbucks -= item.cost;
      state.unlockedIds.push(itemId);
      if (item.type === 'hat') {
        state.equippedHat = itemId;
      } else if (item.type === 'sticker' && !state.activeStickers.includes(itemId)) {
        state.activeStickers.push(itemId);
      }
      save();
      return { ok: true, item, remainingDollarbucks: state.dollarbucks };
    }

    function toggleOrEquipItem(itemId) {
      const catalog = getCatalog();
      const item = catalog ? catalog.UNLOCKABLES.find((u) => u.id === itemId) : null;
      if (!item || !state.unlockedIds.includes(itemId)) {
        return { ok: false, reason: 'locked' };
      }
      if (item.type === 'hat') {
        state.equippedHat = itemId;
      } else if (item.type === 'sticker') {
        if (state.activeStickers.includes(itemId)) {
          state.activeStickers = state.activeStickers.filter((id) => id !== itemId);
        } else {
          state.activeStickers.push(itemId);
        }
      }
      save();
      return { ok: true, state: getState() };
    }

    function exportJSON() {
      ensureToday(state);
      return JSON.stringify(state, null, 2);
    }

    function importJSON(jsonText) {
      const snapshot = cloneProfile(state);
      const prevRaw = storage.getItem(STORAGE_KEY);
      try {
        if (typeof jsonText !== 'string' || !jsonText.trim()) {
          throw new Error('Empty JSON input');
        }
        const parsed = JSON.parse(jsonText);
        const validation = validateProfileData(parsed);
        if (!validation.ok) {
          throw new Error(validation.error);
        }
        const next = normalizeProfile(parsed, nowFn());
        state = next;
        const saved = save();
        if (!saved) {
          throw new Error('Failed to write profile to storage');
        }
        return { ok: true, profile: getState() };
      } catch (err) {
        state = snapshot;
        if (prevRaw !== null) {
          try {
            storage.setItem(STORAGE_KEY, prevRaw);
          } catch (_e) {
            // ignore rollback write failure
          }
        }
        return { ok: false, error: err && err.message ? err.message : 'Invalid profile JSON' };
      }
    }

    function resetToday() {
      state.daily = {
        date: getTodayKey(nowFn()),
        ordersCompleted: 0,
        accurateCounts: 0,
        wordsHeard: [],
        scenesPlayed: [],
      };
      save();
      return getState();
    }

    function resetAll() {
      state = createDefaultProfile(nowFn());
      save();
      return getState();
    }

    return {
      STORAGE_KEY,
      getState,
      setMode,
      setActiveScene,
      setAudioSettings,
      recordWordHeard,
      recordWordsHeard,
      recordAccurateCount,
      awardOrderCompletion,
      unlockItem,
      toggleOrEquipItem,
      exportJSON,
      importJSON,
      resetToday,
      resetAll,
    };
  }

  const api = {
    STORAGE_KEY,
    SCHEMA_VERSION,
    getTodayKey,
    createDefaultProfile,
    validateProfileData,
    createProfileStore,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyProfile = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
