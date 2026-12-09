(function (root) {
  'use strict';

  function getCatalog() {
    if (root.BlueyCatalog) return root.BlueyCatalog;
    if (typeof require === 'function') {
      return require('./catalog.js');
    }
    throw new Error('BlueyCatalog must be loaded before BlueyOrder');
  }

  function randInt(min, max, rng) {
    const r = typeof rng === 'function' ? rng() : Math.random();
    return min + Math.floor(r * (max - min + 1));
  }

  function shuffle(list, rng) {
    const arr = list.slice();
    const rFn = typeof rng === 'function' ? rng : Math.random;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rFn() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function getOrderSignature(items) {
    if (!Array.isArray(items) || items.length === 0) return 'free';
    return items
      .slice()
      .sort((a, b) => a.ingredientId.localeCompare(b.ingredientId))
      .map((it) => `${it.ingredientId}:${it.count}`)
      .join('|');
  }

  function cleanVoiceClips(list) {
    if (!Array.isArray(list)) return [];
    return list.filter((clip) => typeof clip === 'string' && clip.trim().length > 0);
  }

  function buildOrderSpeech(sceneId, items, options) {
    const catalog = getCatalog();
    const opts = options || {};
    if (!items || items.length === 0) {
      return {
        text: 'Make anything yummy you like!',
        voiceClips: ['child_make_anything'],
        words: [],
      };
    }

    const parts = items.map((it) => catalog.formatIngredientPhrase(it.ingredientId, it.count));
    let listText = '';
    if (parts.length === 1) {
      listText = parts[0];
    } else if (parts.length === 2) {
      listText = `${parts[0]} and ${parts[1]}`;
    } else {
      listText = `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
    }

    const voiceClips = [];
    let text = '';

    if (opts.isEdamameEasterEgg) {
      text = `Ooh! Edamame beans! ${capitalize(listText)}, please!`;
      voiceClips.push('child_edamame_order');
    } else if (sceneId === 'fancy') {
      text = `May I have ${listText}, please?`;
      voiceClips.push(opts.speakerProfile === 'mum' ? 'mum_may_i_have_prefix' : 'polite_may_i_have');
    } else if (sceneId === 'pavlova') {
      text = `Pavlova with ${listText}, please!`;
      voiceClips.push('child_pavlova_with');
    } else if (sceneId === 'takeaway') {
      text = `Takeaway! ${capitalize(listText)}, please!`;
      voiceClips.push('takeaway_prefix');
    } else {
      text = `${capitalize(listText)}, please!`;
    }

    if (!opts.isEdamameEasterEgg) {
      items.forEach((it, idx) => {
        const ing = catalog.getIngredient(it.ingredientId);
        if (idx > 0) {
          voiceClips.push('word_and');
        }
        voiceClips.push(`num_${it.count}`);
        const ingKey = ing ? (it.count === 1 ? ing.voiceKey : ing.voicePluralKey) : null;
        if (ingKey) {
          voiceClips.push(ingKey);
        }
      });
      voiceClips.push('polite_please');
    }

    const words = [];
    for (const it of items) {
      const ing = catalog.getIngredient(it.ingredientId);
      if (ing) {
        words.push(ing.name);
        if (ing.color && ing.color !== 'white' && ing.color !== 'brown') {
          words.push(ing.color);
        }
      }
      words.push(catalog.numberWord(it.count));
    }
    if (sceneId === 'fancy') {
      words.push('please', 'thank you');
    } else if (sceneId === 'pavlova') {
      words.push('pavlova', 'bonjour');
    } else if (sceneId === 'takeaway') {
      words.push('takeaway', 'please');
    }

    return { text, voiceClips: cleanVoiceClips(voiceClips), words: Array.from(new Set(words)) };
  }

  function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function generateOrder(sceneId, modeId, options) {
    const catalog = getCatalog();
    const opts = options || {};
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const prevSignature = opts.previousSignature || '';
    const scene = catalog.getScene(sceneId);
    const mode = catalog.getMode(modeId);

    if (mode.id === 'free') {
      const customer = scene.customers[0] || 'bandit';
      return {
        id: `ord_${Date.now()}_${Math.floor(rng() * 10000)}`,
        sceneId: scene.id,
        modeId: 'free',
        customer,
        items: [],
        totalCount: 0,
        signature: 'free',
        isEdamameEasterEgg: false,
        showAdditionHint: false,
        speech: buildOrderSpeech(scene.id, [], {}),
        wrongServeCount: 0,
        hintIngredientIds: [],
        hintRemoveIds: [],
      };
    }

    // Pavlova Edamame Easter egg chance (respects level orderProfile.specialChance if provided)
    const levelProfile = opts.orderProfile || null;
    const allowEasterEgg = scene.id === 'pavlova' && scene.easterEgg;
    const eggProb =
      levelProfile && typeof levelProfile.specialChance === 'number' ? levelProfile.specialChance : 0.18;
    const triggerEasterEgg =
      allowEasterEgg &&
      (opts.forceEasterEgg === true ||
        (opts.forceEasterEgg !== false && prevSignature !== 'edamame:3' && rng() < eggProb));

    if (triggerEasterEgg) {
      const eggMaxTotal = levelProfile ? levelProfile.maxTotal : mode.maxTotal;
      const eggCount = mode.id === 'l1' ? Math.min(3, eggMaxTotal) : Math.min(4, eggMaxTotal);
      const items = [{ ingredientId: 'edamame', count: eggCount }];
      const signature = getOrderSignature(items);
      return {
        id: `ord_${Date.now()}_${Math.floor(rng() * 10000)}`,
        sceneId: scene.id,
        modeId: mode.id,
        customer: 'bluey',
        speakerId: 'bluey',
        voiceProfile: 'child',
        items,
        totalCount: eggCount,
        signature,
        isEdamameEasterEgg: true,
        showAdditionHint: false,
        speech: buildOrderSpeech(scene.id, items, { isEdamameEasterEgg: true }),
        wrongServeCount: 0,
        hintIngredientIds: [],
        hintRemoveIds: [],
      };
    }

    const pool =
      scene.id === 'pavlova' && Array.isArray(scene.regularIngredients)
        ? scene.regularIngredients.slice()
        : scene.ingredients.slice();

    const effMinTypes = levelProfile ? levelProfile.minTypes : mode.minTypes;
    const effMaxTypes = levelProfile ? levelProfile.maxTypes : mode.maxTypes;
    const effMinTotal = levelProfile ? levelProfile.minTotal : mode.minTotal;
    const effMaxTotal = levelProfile ? levelProfile.maxTotal : mode.maxTotal;

    let bestItems = null;
    let bestSig = '';

    for (let attempt = 0; attempt < 24; attempt++) {
      const maxTypesCap = Math.min(effMaxTypes, pool.length);
      const minTypesCap = Math.min(effMinTypes, maxTypesCap);

      // Pavlova favors 2 ingredients in L1 so 5-within concrete addition shines (e.g. 2 + 2 = 4)
      let typeCount;
      if (scene.id === 'pavlova' && mode.id === 'l1' && minTypesCap < maxTypesCap) {
        typeCount = rng() < 0.72 ? Math.min(2, maxTypesCap) : minTypesCap;
      } else {
        typeCount = randInt(minTypesCap, maxTypesCap, rng);
      }

      const chosenIds = shuffle(pool, rng).slice(0, typeCount);

      // Determine total budget within [max(typeCount, effMinTotal), max(typeCount, effMaxTotal)]
      const minBudget = Math.max(typeCount, effMinTotal);
      const maxBudget = Math.max(minBudget, effMaxTotal);
      const totalTarget = randInt(minBudget, maxBudget, rng);

      // Distribute counts >= 1 across chosenIds
      const counts = new Array(typeCount).fill(1);
      let remaining = totalTarget - typeCount;
      while (remaining > 0) {
        const idx = randInt(0, typeCount - 1, rng);
        // Keep single-ingredient count friendly (<= 4 in L1, <= 5 in L2)
        const perItemCap = mode.id === 'l1' ? 4 : 5;
        if (counts[idx] < perItemCap) {
          counts[idx] += 1;
          remaining -= 1;
        } else {
          // Find any under cap
          const openIdx = counts.findIndex((c) => c < perItemCap);
          if (openIdx === -1) break;
          counts[openIdx] += 1;
          remaining -= 1;
        }
      }

      const items = chosenIds.map((ingredientId, i) => ({
        ingredientId,
        count: counts[i],
      }));
      const sig = getOrderSignature(items);
      bestItems = items;
      bestSig = sig;
      if (!prevSignature || sig !== prevSignature) {
        break;
      }
    }

    const totalCount = bestItems.reduce((sum, it) => sum + it.count, 0);
    const customerPool = scene.customers || ['bluey'];
    const customer = customerPool[randInt(0, customerPool.length - 1, rng)];

    // In Fancy Restaurant, alternate speaker between Bandit (dad) and Chilli (mum)
    let speakerId = customer;
    let voiceProfile = 'child';
    if (customer === 'bandit_chilli') {
      const turnIdx = typeof opts.fancyTurnIndex === 'number' ? opts.fancyTurnIndex : 0;
      const isMum = turnIdx % 2 === 1;
      speakerId = isMum ? 'chilli' : 'bandit';
      voiceProfile = isMum ? 'mum' : 'dad';
    } else if (catalog.CHARACTERS[customer]) {
      voiceProfile = catalog.CHARACTERS[customer].voiceProfile || 'child';
    }

    return {
      id: `ord_${Date.now()}_${Math.floor(rng() * 10000)}`,
      sceneId: scene.id,
      modeId: mode.id,
      customer,
      speakerId,
      voiceProfile,
      items: bestItems,
      totalCount,
      signature: bestSig,
      isEdamameEasterEgg: false,
      showAdditionHint: scene.id === 'pavlova' && bestItems.length === 2 && totalCount <= 5,
      speech: buildOrderSpeech(scene.id, bestItems, { speakerProfile: voiceProfile }),
      wrongServeCount: 0,
      hintIngredientIds: [],
      hintRemoveIds: [],
    };
  }

  function countPlateItems(plateItems) {
    const counts = Object.create(null);
    if (!Array.isArray(plateItems)) return counts;
    for (const entry of plateItems) {
      const id = typeof entry === 'string' ? entry : entry && entry.ingredientId;
      if (!id) continue;
      counts[id] = (counts[id] || 0) + 1;
    }
    return counts;
  }

  function evaluateServe(order, plateItems, options) {
    const catalog = getCatalog();
    const opts = options || {};
    const plateCounts = countPlateItems(plateItems);
    const totalOnPlate = Object.values(plateCounts).reduce((a, b) => a + b, 0);

    // Free play mode: any plate with >= 1 item succeeds with funny Bandit reaction!
    if (!order || order.modeId === 'free') {
      if (totalOnPlate === 0) {
        return {
          status: 'empty_free',
          matched: false,
          clearPlate: false,
          customerMood: 'expectant',
          messageEn: 'Put some yummy food on the plate first!',
          messageZh: '先放一点喜欢的食材到盘子里吧！',
          voiceClips: ['child_put_food_first'],
          dollarbucks: 0,
          wrongServeCount: 0,
          showFrustrationHint: false,
          hintIngredientIds: [],
          hintRemoveIds: [],
        };
      }
      const reactions = catalog.FREE_PLAY_REACTIONS;
      const idx =
        typeof opts.reactionIndex === 'number'
          ? opts.reactionIndex % reactions.length
          : Math.floor((typeof opts.rng === 'function' ? opts.rng() : Math.random()) * reactions.length);
      const reaction = reactions[idx];
      return {
        status: 'free_success',
        matched: true,
        clearPlate: true,
        customerMood: reaction.mood,
        messageEn: reaction.text,
        messageZh: reaction.zh,
        voiceClips: cleanVoiceClips(reaction.voiceKeys),
        dollarbucks: 1,
        wrongServeCount: 0,
        showFrustrationHint: false,
        hintIngredientIds: [],
        hintRemoveIds: [],
      };
    }

    const requiredMap = Object.create(null);
    for (const item of order.items) {
      requiredMap[item.ingredientId] = (requiredMap[item.ingredientId] || 0) + item.count;
    }

    const missing = [];
    const extra = [];

    for (const [id, reqCount] of Object.entries(requiredMap)) {
      const have = plateCounts[id] || 0;
      if (have < reqCount) {
        missing.push({ ingredientId: id, diff: reqCount - have, need: reqCount, have });
      } else if (have > reqCount) {
        extra.push({ ingredientId: id, diff: have - reqCount, need: reqCount, have });
      }
    }

    for (const [id, have] of Object.entries(plateCounts)) {
      if (!requiredMap[id] && have > 0) {
        extra.push({ ingredientId: id, diff: have, need: 0, have });
      }
    }

    if (missing.length === 0 && extra.length === 0) {
      const scene = catalog.getScene(order.sceneId);
      const baseCoin = scene.rewardBase || 1;
      const modeBonus = order.modeId === 'l2' ? 1 : 0;
      const zeroMistakeBonus = (order.wrongServeCount || 0) === 0 ? 1 : 0;
      const eggBonus = order.isEdamameEasterEgg ? 1 : 0;
      const dollarbucks = baseCoin + modeBonus + zeroMistakeBonus + eggBonus;

      const additionEquation =
        order.items.length === 2
          ? `${order.items[0].count} + ${order.items[1].count} = ${order.totalCount}`
          : null;

      return {
        status: 'exact',
        matched: true,
        clearPlate: true,
        customerMood: order.sceneId === 'fancy' ? 'love' : 'happy',
        messageEn: scene.celebrationPhrase,
        messageZh:
          order.sceneId === 'fancy'
            ? '爸爸妈妈来了一个 Smoochy Kiss！'
            : order.sceneId === 'pavlova'
              ? '太棒啦！Bonjour！超美味巴甫洛娃！'
              : order.sceneId === 'takeaway'
                ? '外卖打包完成！快来掰开幸运饼干吧！'
                : '太棒啦！彩虹沙拉大成功！',
        voiceClips: cleanVoiceClips(scene.celebrationVoiceKeys),
        dollarbucks,
        additionEquation,
        wrongServeCount: 0,
        showFrustrationHint: false,
        hintIngredientIds: [],
        hintRemoveIds: [],
      };
    }

    // Mismatch: NEVER clear plate, NEVER punish!
    const nextWrongCount = (order.wrongServeCount || 0) + 1;
    const showFrustrationHint = nextWrongCount >= 2;
    const hintIngredientIds = showFrustrationHint ? missing.map((m) => m.ingredientId) : [];
    const hintRemoveIds = showFrustrationHint ? extra.map((e) => e.ingredientId) : [];

    // Prioritize gentle hint: if extra wrong items or too many, tell them gently; otherwise tell what's missing
    let status = 'missing';
    let messageEn = '';
    let messageZh = '';
    let voiceClips = [];

    if (extra.length > 0) {
      status = 'extra';
      const firstExtra = extra[0];
      const ing = catalog.getIngredient(firstExtra.ingredientId);
      const ingPlural = ing ? ing.plural : firstExtra.ingredientId;
      const ingName = ing ? ing.name : firstExtra.ingredientId;
      if (firstExtra.need === 0) {
        messageEn = `Oops! No ${ingName} this time! Tap it to take it out.`;
        messageZh = `哎呀，这次不需要${ing ? ing.labelZh : ingName}，点一下就能拿出来哦！`;
        voiceClips = ['hint_oops', 'word_no'];
        if (ing && ing.voiceKey) voiceClips.push(ing.voiceKey);
      } else {
        messageEn = `Oops, too many ${ingPlural}!`;
        messageZh = `哎呀，${ing ? ing.labelZh : ingName}多放了 ${firstExtra.diff} 个，点一下拿出来吧！`;
        voiceClips = ['hint_oops_too_many'];
        if (ing && ing.voicePluralKey) voiceClips.push(ing.voicePluralKey);
      }
    } else {
      status = 'missing';
      const firstMissing = missing[0];
      const ing = catalog.getIngredient(firstMissing.ingredientId);
      const countWord = capitalize(catalog.numberWord(firstMissing.diff));
      const ingWord = ing ? (firstMissing.diff === 1 ? ing.name : ing.plural) : firstMissing.ingredientId;
      messageEn = `Almost! ${countWord} more ${ingWord}, please!`;
      messageZh = `快做好啦！还差 ${firstMissing.diff} 个${ing ? ing.labelZh : firstMissing.ingredientId}哦！`;
      voiceClips = ['hint_almost', `num_${firstMissing.diff}`, 'word_more'];
      const ingKey = ing ? (firstMissing.diff === 1 ? ing.voiceKey : ing.voicePluralKey) : null;
      if (ingKey) voiceClips.push(ingKey);
      voiceClips.push('polite_please');
    }

    return {
      status,
      matched: false,
      clearPlate: false,
      customerMood: 'puzzled',
      messageEn,
      messageZh,
      voiceClips: cleanVoiceClips(voiceClips),
      missing,
      extra,
      dollarbucks: 0,
      wrongServeCount: nextWrongCount,
      showFrustrationHint,
      hintIngredientIds,
      hintRemoveIds,
    };
  }

  function calculateOrderScore(options) {
    const opts = options || {};
    const base = 10;
    const isFree = opts.modeId === 'free';
    const wrongCount = Math.max(0, Math.floor(opts.wrongServeCount || 0));
    const accuracyBonus = isFree || wrongCount === 0 ? 5 : 0;
    const cookBonus = opts.cooked ? 5 : 0;
    return {
      base,
      accuracyBonus,
      cookBonus,
      total: base + accuracyBonus + cookBonus,
    };
  }

  function calculateLevelStars(levelMistakes, modeId) {
    if (modeId === 'free') return 3;
    const mistakes = Math.max(0, Math.floor(levelMistakes || 0));
    if (mistakes <= 1) return 3;
    if (mistakes <= 3) return 2;
    return 1;
  }

  function createServeLock() {
    let locked = false;
    return {
      isLocked() {
        return locked;
      },
      acquire() {
        if (locked) return false;
        locked = true;
        return true;
      },
      release() {
        locked = false;
      },
    };
  }

  const api = {
    getOrderSignature,
    buildOrderSpeech,
    generateOrder,
    countPlateItems,
    evaluateServe,
    calculateOrderScore,
    calculateLevelStars,
    createServeLock,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyOrder = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
