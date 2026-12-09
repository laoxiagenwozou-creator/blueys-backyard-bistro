(function (root) {
  'use strict';

  const POKE_COOLDOWN_MS = 650;
  const POKE_ANIMS = ['poke-jump', 'poke-spin', 'poke-wiggle-tongue'];

  const COOKING_CONFIGS = {
    bbq: {
      id: 'toss_salad',
      sceneId: 'bbq',
      propKey: 'prop_spoon',
      stepsRequired: 3,
      titleZh: '疯狂拌沙拉！',
      hintZh: '在碗上划圈 或 点 3 下大木勺',
      hintEn: 'Swirl or tap the big spoon!',
      stepLabels: ['拌一拌！Toss!', '再翻一翻！Swirl!', '彩虹沙拉酱！Yum!'],
      supportsSwirl: true,
      supportsHold: false,
    },
    pavlova: {
      id: 'pipe_cream',
      sceneId: 'pavlova',
      propKey: 'prop_piping_bag',
      stepsRequired: 3,
      titleZh: '挤奶油 & 撒彩虹糖！',
      hintZh: '按住或连点奶油袋，最后撒彩虹糖珠',
      hintEn: 'Pipe fluffy cream & add rainbow sprinkles!',
      stepLabels: ['挤第一圈奶油！', '奶油山变蓬松啦！', '撒上彩虹糖珠！✨'],
      supportsSwirl: false,
      supportsHold: true,
    },
    fancy: {
      id: 'cloche_reveal',
      sceneId: 'fancy',
      propKey: 'prop_cloche',
      stepsRequired: 2,
      titleZh: '银色餐盖滋滋出炉！',
      hintZh: '先点一下滋滋加热，再亲手掀开大餐盖',
      hintEn: 'Sizzle it up, then lift the silver cloche!',
      stepLabels: ['滋滋滋～冒出爱心蒸汽！', '叮！亲手掀开大餐盖！✨'],
      supportsSwirl: false,
      supportsHold: false,
    },
    takeaway: {
      id: 'wok_toss',
      sceneId: 'takeaway',
      propKey: 'prop_wok',
      stepsRequired: 3,
      titleZh: '火焰颠锅 & 封盒！',
      hintZh: '连点 2 下火焰颠勺，再点 1 下折盖封盒',
      hintEn: 'Toss the flaming wok, then fold the box!',
      stepLabels: ['呼啦！火焰颠勺 1！🔥', '呼啦！火焰颠勺 2！🔥', '咔哒！折盖封盒递给爸爸！📦'],
      supportsSwirl: false,
      supportsHold: false,
    },
  };

  function getCookingConfig(sceneId) {
    return COOKING_CONFIGS[sceneId] || COOKING_CONFIGS.bbq;
  }

  function createCookStepMachine(sceneId) {
    const cfg = getCookingConfig(sceneId);
    let step = 0;
    let active = false;
    let completed = false;
    let pendingServeResult = null;

    return {
      getConfig() {
        return cfg;
      },
      start(serveResult) {
        active = true;
        completed = false;
        step = 0;
        pendingServeResult = serveResult || null;
        return this.getState();
      },
      advance() {
        if (!active || completed) return this.getState();
        step = Math.min(cfg.stepsRequired, step + 1);
        if (step >= cfg.stepsRequired) {
          completed = true;
          active = false;
        }
        return this.getState();
      },
      skip() {
        if (!active) return this.getState();
        step = cfg.stepsRequired;
        completed = true;
        active = false;
        return this.getState();
      },
      reset() {
        active = false;
        completed = false;
        step = 0;
        pendingServeResult = null;
        return this.getState();
      },
      getState() {
        return {
          sceneId: cfg.sceneId,
          mechanicId: cfg.id,
          propKey: cfg.propKey,
          active,
          completed,
          step,
          stepsRequired: cfg.stepsRequired,
          progress: cfg.stepsRequired > 0 ? step / cfg.stepsRequired : 1,
          currentStepLabel:
            cfg.stepLabels[Math.min(step, cfg.stepLabels.length - 1)] || cfg.titleZh,
          pendingServeResult,
          config: cfg,
        };
      },
    };
  }

  function createPokeController(options) {
    const opts = options || {};
    const cooldownMs = typeof opts.cooldownMs === 'number' ? opts.cooldownMs : POKE_COOLDOWN_MS;
    const nowFn = typeof opts.now === 'function' ? opts.now : () => Date.now();
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const lastPokeByRole = Object.create(null);

    const POKE_LINES = {
      bluey: [
        { text: 'Wackadoo!', clips: ['child_wackadoo'], voiceProfile: 'child' },
        { text: 'Hooray!', clips: ['child_hooray'], voiceProfile: 'child' },
        { text: 'Yummy!', clips: ['child_yummy'], voiceProfile: 'child' },
      ],
      bingo: [
        { text: 'Hooray!', clips: ['child_hooray'], voiceProfile: 'child' },
        { text: 'Wackadoo!', clips: ['child_wackadoo'], voiceProfile: 'child' },
        { text: 'Here you go!', clips: ['polite_here_you_go'], voiceProfile: 'child' },
      ],
      bandit: [
        { text: 'Bonjour!', clips: ['dad_bonjour'], voiceProfile: 'dad' },
        { text: 'Ooh la la!', clips: ['dad_ooh_la_la'], voiceProfile: 'dad' },
        { text: 'Wackadoo!', clips: ['dad_wackadoo'], voiceProfile: 'dad' },
        { text: 'Oh, biscuits!', clips: ['dad_biscuits'], voiceProfile: 'dad' },
      ],
      chilli: [
        { text: 'Oh, lovely!', clips: ['mum_lovely'], voiceProfile: 'mum' },
        { text: 'Mmm, delicious!', clips: ['mum_yummy'], voiceProfile: 'mum' },
        { text: 'Thank you so much!', clips: ['mum_thank_you'], voiceProfile: 'mum' },
      ],
    };

    function poke(roleKey, charId) {
      const now = nowFn();
      const prev = lastPokeByRole[roleKey] || -Infinity;
      if (now - prev < cooldownMs) {
        return { accepted: false, remainingMs: Math.max(0, cooldownMs - (now - prev)) };
      }
      lastPokeByRole[roleKey] = now;
      const animClass = POKE_ANIMS[Math.floor(rng() * POKE_ANIMS.length)];
      const pool = POKE_LINES[charId] || POKE_LINES.bluey;
      const line = pool[Math.floor(rng() * pool.length)];
      return {
        accepted: true,
        roleKey,
        charId,
        animClass,
        line,
      };
    }

    return {
      poke,
      cooldownMs,
    };
  }

  function isWildDarkCuisine(modeId, plateItems) {
    if (modeId !== 'free' || !Array.isArray(plateItems) || plateItems.length === 0) {
      return false;
    }
    const distinct = new Set(
      plateItems
        .map((it) => (typeof it === 'string' ? it : it && it.ingredientId))
        .filter(Boolean)
    );
    return distinct.size >= 5 || plateItems.length >= 6;
  }

  function buildDarkCuisineReaction() {
    return {
      isSpicyComedy: true,
      customerMood: 'silly',
      en: 'Whoa! Spicy! Oh, biscuits — Bonjour?! Haha!',
      zh: '哇！辣冒烟啦！爸爸硬着头皮吃完哈哈大笑！',
      voiceClips: ['dad_biscuits', 'dad_bonjour', 'dad_yummy'],
      voiceProfile: 'dad',
    };
  }

  function createRoundTokenGuard() {
    let token = 1;
    return {
      current() {
        return token;
      },
      next() {
        token += 1;
        return token;
      },
      isValid(t) {
        return t === token;
      },
    };
  }

  function createSwirlGuard(options) {
    const opts = options || {};
    const thresholdPx = typeof opts.thresholdPx === 'number' ? opts.thresholdPx : 75;
    const throttleMs = typeof opts.throttleMs === 'number' ? opts.throttleMs : 180;
    const nowFn = typeof opts.now === 'function' ? opts.now : () => Date.now();

    let activePointerId = null;
    let lastX = 0;
    let lastY = 0;
    let accumDist = 0;
    let lastTriggerTime = -Infinity;

    return {
      start(pointerId, x, y) {
        activePointerId = pointerId;
        lastX = x;
        lastY = y;
        accumDist = 0;
      },
      move(pointerId, x, y) {
        if (activePointerId === null || pointerId !== activePointerId) {
          return { triggered: false, reason: 'wrong_pointer' };
        }
        const dx = x - lastX;
        const dy = y - lastY;
        lastX = x;
        lastY = y;
        accumDist += Math.hypot(dx, dy);
        if (accumDist < thresholdPx) {
          return { triggered: false, reason: 'below_threshold' };
        }
        const now = nowFn();
        if (now - lastTriggerTime < throttleMs) {
          accumDist = 0;
          return { triggered: false, reason: 'throttled' };
        }
        accumDist = 0;
        lastTriggerTime = now;
        return { triggered: true };
      },
      end(pointerId) {
        if (pointerId === undefined || pointerId === activePointerId) {
          activePointerId = null;
          accumDist = 0;
          return true;
        }
        return false;
      },
      reset() {
        activePointerId = null;
        accumDist = 0;
        lastTriggerTime = -Infinity;
      },
      getActivePointerId() {
        return activePointerId;
      },
    };
  }

  const api = {
    POKE_COOLDOWN_MS,
    POKE_ANIMS,
    COOKING_CONFIGS,
    getCookingConfig,
    createCookStepMachine,
    createPokeController,
    isWildDarkCuisine,
    buildDarkCuisineReaction,
    createRoundTokenGuard,
    createSwirlGuard,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyAnimator = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
