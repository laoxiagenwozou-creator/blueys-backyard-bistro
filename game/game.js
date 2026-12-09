(function (root) {
  'use strict';

  function capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  function createGame(container) {
    const catalog = root.BlueyCatalog;
    const profileStore = root.BlueyProfile.createProfileStore();
    const orderMod = root.BlueyOrder;
    const audio = root.BlueyAudio.createAudioEngine();
    const serveLock = orderMod.createServeLock();

    let currentOrder = null;
    let previousSignature = '';
    let fancyTurnIndex = 0;
    let fortuneIndex = 0;
    let plateItems = [];
    let customerMood = 'expectant';
    let chefMood = 'expectant';
    let feedback = null;
    let waitingForPhone = false;
    let celebrating = false;
    let uidCounter = 1;
    let nextOrderTimer = null;
    let hasUnlockedAudio = false;

    const initialProfile = profileStore.getState();
    audio.setBgmEnabled(initialProfile.bgmEnabled);
    audio.setVoiceEnabled(initialProfile.voiceEnabled);

    function unlockAudioOnce() {
      if (hasUnlockedAudio) return;
      hasUnlockedAudio = true;
      audio.unlock();
      const p = profileStore.getState();
      audio.setBgmEnabled(p.bgmEnabled);
    }

    function clearTimers() {
      if (nextOrderTimer) {
        clearTimeout(nextOrderTimer);
        nextOrderTimer = null;
      }
    }

    function getActiveScene() {
      const p = profileStore.getState();
      return catalog.getScene(p.activeScene);
    }

    function renderAll() {
      const profile = profileStore.getState();
      const scene = catalog.getScene(profile.activeScene);
      ui.render({
        profile,
        scene,
        order: currentOrder,
        plateItems,
        customerMood,
        chefMood,
        feedback,
        waitingForPhone,
        celebrating,
      });
    }

    function speakCurrentOrder() {
      if (!currentOrder || waitingForPhone) return;
      const profile = profileStore.getState();
      const mode = catalog.getMode(profile.mode);
      const customerChar = catalog.CHARACTERS[currentOrder.customer];
      const voiceProfile =
        currentOrder.voiceProfile ||
        (currentOrder.customer === 'bandit' || currentOrder.customer === 'bandit_chilli'
          ? 'dad'
          : (customerChar && customerChar.voiceProfile) || 'child');

      if (currentOrder.speech && Array.isArray(currentOrder.speech.words)) {
        profileStore.recordWordsHeard(currentOrder.speech.words);
      }

      audio.speak({
        text: currentOrder.speech ? currentOrder.speech.text : '',
        clips: currentOrder.speech ? currentOrder.speech.voiceClips : [],
        rate: mode.speechRate,
        voiceProfile,
      });
    }

    function createRoundOrder(sceneId, modeId) {
      const turnIdx = sceneId === 'fancy' ? fancyTurnIndex++ : 0;
      return orderMod.generateOrder(sceneId, modeId, {
        previousSignature,
        fancyTurnIndex: turnIdx,
      });
    }

    function startNewRound(opts) {
      const options = opts || {};
      clearTimers();
      serveLock.release();
      celebrating = false;
      plateItems = [];
      feedback = null;
      customerMood = 'expectant';
      chefMood = 'expectant';

      const profile = profileStore.getState();
      const scene = catalog.getScene(profile.activeScene);

      if (options.triggerPhoneIfFancy && scene.requiresPhoneRing && profile.mode !== 'free') {
        waitingForPhone = true;
        currentOrder = null;
        renderAll();
        return;
      }

      waitingForPhone = false;
      currentOrder = createRoundOrder(scene.id, profile.mode);
      previousSignature = currentOrder.signature;
      renderAll();

      if (options.speak !== false && hasUnlockedAudio) {
        speakCurrentOrder();
      }
    }

    function handleAnswerPhone() {
      unlockAudioOnce();
      if (!waitingForPhone) return;
      audio.playPhoneRing();
      waitingForPhone = false;
      const profile = profileStore.getState();
      const scene = catalog.getScene(profile.activeScene);
      currentOrder = createRoundOrder(scene.id, profile.mode);
      previousSignature = currentOrder.signature;
      feedback = {
        type: 'info',
        en: 'Ring ring! Table for two, please!',
        zh: '爸爸 Bandit 和妈妈 Chilli 坐到餐桌边约会啦！',
      };
      renderAll();

      profileStore.recordWordsHeard(['table for two', 'please']);
      audio
        .speak({
          text: 'Ring ring! Table for two, please!',
          clips: ['dad_table_for_two'],
          voiceProfile: 'dad',
          rate: 0.92,
        })
        .then(() => {
          if (!celebrating && currentOrder && currentOrder.sceneId === 'fancy') {
            feedback = null;
            renderAll();
            speakCurrentOrder();
          }
        });
    }

    function handleSwitchScene(sceneId) {
      unlockAudioOnce();
      audio.stopVoice();
      profileStore.setActiveScene(sceneId);
      previousSignature = '';
      startNewRound({ triggerPhoneIfFancy: true, speak: true });
    }

    function handleAddIngredient(ingId) {
      unlockAudioOnce();
      if (waitingForPhone || celebrating || serveLock.isLocked()) return;
      const profile = profileStore.getState();
      const maxCap = profile.mode === 'free' ? 14 : 12;
      if (plateItems.length >= maxCap) return;

      // Clear previous pop flag
      plateItems = plateItems.map((it) => ({ ...it, justAdded: false }));
      plateItems.push({
        uid: `item_${uidCounter++}`,
        ingredientId: ingId,
        justAdded: true,
      });

      const ing = catalog.getIngredient(ingId);
      const countOfThis = plateItems.filter((p) => p.ingredientId === ingId).length;
      const numWord = catalog.numberWord(countOfThis);

      audio.playPop(countOfThis - 1);
      ui.showCountToast(`${capitalize(numWord)}!`, false);

      // Speak clear English number word (and ingredient name on 1st tap for vocabulary)
      const mode = catalog.getMode(profile.mode);
      const spokenText =
        countOfThis === 1 && ing ? `One ${ing.name}!` : `${capitalize(numWord)}!`;
      const spokenClips =
        countOfThis === 1 && ing ? [`num_1`, ing.voiceKey] : [`num_${Math.min(10, countOfThis)}`];

      audio.speak({
        text: spokenText,
        clips: spokenClips,
        rate: mode.speechRate,
        voiceProfile: 'child',
      });

      // Track vocabulary & accurate counting
      if (ing) {
        profileStore.recordWordsHeard([ing.name, numWord]);
      } else {
        profileStore.recordWordHeard(numWord);
      }

      if (currentOrder && currentOrder.items) {
        const req = currentOrder.items.find((it) => it.ingredientId === ingId);
        if (req && countOfThis <= req.count) {
          profileStore.recordAccurateCount(1);
        }
        // Dynamically clear satisfied golden hint glow
        if (req && countOfThis >= req.count && currentOrder.hintIngredientIds.includes(ingId)) {
          currentOrder.hintIngredientIds = currentOrder.hintIngredientIds.filter((id) => id !== ingId);
        }
      }

      feedback = null;
      customerMood = 'expectant';
      renderAll();
    }

    function handleRemovePlateItem(uid) {
      unlockAudioOnce();
      if (waitingForPhone || celebrating || serveLock.isLocked()) return;
      const target = plateItems.find((p) => p.uid === uid);
      if (!target) return;

      plateItems = plateItems.filter((p) => p.uid !== uid).map((it) => ({ ...it, justAdded: false }));
      const remCount = plateItems.filter((p) => p.ingredientId === target.ingredientId).length;
      const remWord = catalog.numberWord(remCount);

      audio.playRemove();
      ui.showCountToast(`${capitalize(remWord)}!`, true);

      const mode = catalog.getMode(profileStore.getState().mode);
      audio.speak({
        text: `${capitalize(remWord)}!`,
        clips: [`num_${Math.min(10, remCount)}`],
        rate: mode.speechRate,
        voiceProfile: 'child',
      });

      // Clear remove hint once count is no longer over
      if (currentOrder && currentOrder.hintRemoveIds.includes(target.ingredientId)) {
        const req = currentOrder.items.find((it) => it.ingredientId === target.ingredientId);
        const need = req ? req.count : 0;
        if (remCount <= need) {
          currentOrder.hintRemoveIds = currentOrder.hintRemoveIds.filter((id) => id !== target.ingredientId);
        }
      }

      feedback = null;
      renderAll();
    }

    function handleServe() {
      unlockAudioOnce();
      if (waitingForPhone || celebrating) return;
      if (!serveLock.acquire()) return;

      audio.playBell();
      const result = orderMod.evaluateServe(currentOrder, plateItems);
      const scene = getActiveScene();

      if (result.matched) {
        celebrating = true;
        customerMood = result.customerMood;
        chefMood = 'happy';

        const rewardWords = (currentOrder && currentOrder.speech && currentOrder.speech.words) || [];
        profileStore.awardOrderCompletion({
          dollarbucks: result.dollarbucks,
          sceneId: scene.id,
          words: [...rewardWords, 'thank you', 'yummy'],
          countAsOrder: true,
        });

        feedback = {
          type: 'success',
          en: result.messageEn,
          zh: result.messageZh,
          equation: result.additionEquation || '',
        };
        renderAll();

        // Play scene celebration FX & audio
        if (scene.id === 'fancy' && result.status === 'exact') {
          audio.playKiss();
          ui.playCelebrationFx({ dollarbucks: result.dollarbucks, hearts: true });
        } else {
          audio.playFanfare();
          ui.playCelebrationFx({ dollarbucks: result.dollarbucks, hearts: result.customerMood === 'love' });
        }

        setTimeout(() => audio.playCoin(), 280);

        const voiceProfile =
          scene.id === 'pavlova' || result.status === 'free_success'
            ? 'dad'
            : scene.id === 'fancy' && currentOrder && currentOrder.voiceProfile === 'mum'
              ? 'mum'
              : 'child';
        audio.speak({
          text: result.messageEn,
          clips: result.voiceClips,
          rate: 0.94,
          voiceProfile,
        });

        if (scene.hasFortuneCookieEgg && catalog.FORTUNE_COOKIES && catalog.FORTUNE_COOKIES.length > 0) {
          const cookie = catalog.FORTUNE_COOKIES[fortuneIndex % catalog.FORTUNE_COOKIES.length];
          fortuneIndex += 1;
          nextOrderTimer = setTimeout(() => {
            ui.openFortuneCookie(cookie, false);
          }, 1500);
        } else {
          nextOrderTimer = setTimeout(() => {
            startNewRound({ triggerPhoneIfFancy: false, speak: true });
          }, 2600);
        }
        return;
      }

      // Gentle no-punishment feedback (NEVER clear plate!)
      if (currentOrder) {
        currentOrder.wrongServeCount = result.wrongServeCount;
        currentOrder.hintIngredientIds = result.hintIngredientIds || [];
        currentOrder.hintRemoveIds = result.hintRemoveIds || [];
      }
      customerMood = result.customerMood || 'puzzled';
      feedback = {
        type: 'hint',
        en: result.messageEn,
        zh: result.messageZh,
      };
      renderAll();

      audio.playGentleHint();
      const mode = catalog.getMode(profileStore.getState().mode);
      audio.speak({
        text: result.messageEn,
        clips: result.voiceClips,
        rate: mode.speechRate,
        voiceProfile: 'child',
      });

      setTimeout(() => serveLock.release(), 420);
    }

    function handleTapChef() {
      unlockAudioOnce();
      const scene = getActiveScene();
      chefMood = 'happy';
      renderAll();

      if (scene.id === 'pavlova') {
        profileStore.recordWordHeard('bonjour');
        audio.speak({
          text: 'Bonjour! Ooh la la!',
          clips: ['dad_bonjour', 'dad_ooh_la_la'],
          voiceProfile: 'dad',
          rate: 0.95,
        });
      } else {
        profileStore.recordWordHeard('here you go');
        audio.speak({
          text: 'Here you go! Wackadoo!',
          clips: ['polite_here_you_go', 'child_wackadoo'],
          voiceProfile: 'child',
          rate: 0.92,
        });
      }

      setTimeout(() => {
        if (!celebrating) {
          chefMood = 'expectant';
          renderAll();
        }
      }, 1100);
    }

    function handleReplayOrder() {
      unlockAudioOnce();
      if (waitingForPhone) {
        handleAnswerPhone();
        return;
      }
      speakCurrentOrder();
    }

    function handleToggleBgm() {
      unlockAudioOnce();
      const cur = profileStore.getState();
      const next = !cur.bgmEnabled;
      profileStore.setAudioSettings({ bgmEnabled: next });
      audio.setBgmEnabled(next);
      renderAll();
    }

    function handleOpenShop() {
      unlockAudioOnce();
      ui.openShop(profileStore.getState());
    }

    function handleShopAction(itemId) {
      unlockAudioOnce();
      const p = profileStore.getState();
      if (p.unlockedIds.includes(itemId)) {
        profileStore.toggleOrEquipItem(itemId);
        audio.playPop(4);
      } else {
        const res = profileStore.unlockItem(itemId);
        if (res.ok) {
          audio.playFanfare();
          audio.speak({
            text: 'Wackadoo! Hooray!',
            clips: ['child_wackadoo', 'child_hooray'],
            voiceProfile: 'child',
          });
        } else {
          audio.playGentleHint();
        }
      }
      const updated = profileStore.getState();
      ui.openShop(updated);
      renderAll();
    }

    function handleOpenParent() {
      unlockAudioOnce();
      ui.openParentPanel(profileStore.getState());
    }

    function handleSetMode(modeId) {
      profileStore.setMode(modeId);
      previousSignature = '';
      ui.openParentPanel(profileStore.getState());
      startNewRound({ triggerPhoneIfFancy: false, speak: false });
    }

    function handleSetAudio(partial) {
      const updated = profileStore.setAudioSettings(partial);
      audio.setBgmEnabled(updated.bgmEnabled);
      audio.setVoiceEnabled(updated.voiceEnabled);
      renderAll();
    }

    function handleExportProfile() {
      return profileStore.exportJSON();
    }

    function handleImportProfile(jsonText) {
      const res = profileStore.importJSON(jsonText);
      if (res.ok) {
        const updated = profileStore.getState();
        audio.setBgmEnabled(updated.bgmEnabled);
        audio.setVoiceEnabled(updated.voiceEnabled);
        ui.openParentPanel(updated);
        startNewRound({ triggerPhoneIfFancy: false, speak: false });
      }
      return res;
    }

    function handleResetToday() {
      const updated = profileStore.resetToday();
      ui.openParentPanel(updated);
      renderAll();
    }

    function handleTapSticker(stickerId) {
      unlockAudioOnce();
      audio.playStickerSfx(stickerId);
    }

    function handleOpenPictureBook() {
      unlockAudioOnce();
      ui.openPictureBook();
    }

    function handleSpeakBookIngredient(ingId) {
      unlockAudioOnce();
      const ing = catalog.getIngredient(ingId);
      if (!ing) return;
      audio.playPop(3);
      profileStore.recordWordHeard(ing.name);
      audio.speak({
        text: ing.name,
        clips: [ing.voiceKey],
        rate: 0.88,
        voiceProfile: 'child',
      });
    }

    function handleSpeakBookCharacter(charId) {
      unlockAudioOnce();
      const ch = catalog.CHARACTERS[charId];
      if (!ch) return;
      audio.playPop(5);
      profileStore.recordWordHeard(ch.name);
      audio.speak({
        text: ch.catchphraseEn || ch.name,
        clips: ch.catchphraseVoiceKeys || [],
        rate: 0.92,
        voiceProfile: ch.voiceProfile || 'child',
      });
    }

    function handleCrackFortuneCookie(cookie) {
      unlockAudioOnce();
      audio.playCrack();
      ui.openFortuneCookie(cookie, true);
      profileStore.recordWordHeard('fortune cookie');
      audio.speak({
        text: cookie.en,
        clips: [cookie.voiceKey],
        rate: 0.9,
        voiceProfile: 'child',
      });
    }

    function handleReplayFortuneCookie(cookie) {
      unlockAudioOnce();
      audio.speak({
        text: cookie.en,
        clips: [cookie.voiceKey],
        rate: 0.88,
        voiceProfile: 'child',
      });
    }

    function handleContinueAfterFortune() {
      unlockAudioOnce();
      startNewRound({ triggerPhoneIfFancy: false, speak: true });
    }

    const ui = root.BlueyUI.createUI(container, {
      onSwitchScene: handleSwitchScene,
      onAddIngredient: handleAddIngredient,
      onRemovePlateItem: handleRemovePlateItem,
      onServe: handleServe,
      onAnswerPhone: handleAnswerPhone,
      onTapChef: handleTapChef,
      onReplayOrder: handleReplayOrder,
      onToggleBgm: handleToggleBgm,
      onOpenShop: handleOpenShop,
      onShopAction: handleShopAction,
      onOpenParent: handleOpenParent,
      onSetMode: handleSetMode,
      onSetAudio: handleSetAudio,
      onExportProfile: handleExportProfile,
      onImportProfile: handleImportProfile,
      onResetToday: handleResetToday,
      onTapSticker: handleTapSticker,
      onOpenPictureBook: handleOpenPictureBook,
      onSpeakBookIngredient: handleSpeakBookIngredient,
      onSpeakBookCharacter: handleSpeakBookCharacter,
      onCrackFortuneCookie: handleCrackFortuneCookie,
      onReplayFortuneCookie: handleReplayFortuneCookie,
      onContinueAfterFortune: handleContinueAfterFortune,
    });

    container.addEventListener('pointerdown', unlockAudioOnce, { passive: true });

    // Start initial scene
    startNewRound({
      triggerPhoneIfFancy: getActiveScene().requiresPhoneRing,
      speak: false,
    });

    return {
      profileStore,
      audio,
      getState: () => ({
        currentOrder,
        plateItems,
        waitingForPhone,
        celebrating,
      }),
    };
  }

  if (typeof document !== 'undefined') {
    const boot = () => {
      const mount = document.getElementById('app');
      if (mount) {
        root.BlueyGameInstance = createGame(mount);
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }

  const api = { createGame };
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyGame = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
