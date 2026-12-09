(function (root) {
  'use strict';

  function capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  function createGame(container) {
    const catalog = root.BlueyCatalog;
    const profileStore = root.BlueyProfile.createProfileStore();
    const orderMod = root.BlueyOrder;
    const animator = root.BlueyAnimator;
    const audio = root.BlueyAudio.createAudioEngine();
    const serveLock = orderMod.createServeLock();
    const pokeCtrl = animator.createPokeController();
    const roundToken = animator.createRoundTokenGuard();

    let currentOrder = null;
    let cookMachine = animator.createCookStepMachine(profileStore.getState().activeScene);
    let previousSignature = '';
    let fancyTurnIndex = 0;
    let fortuneIndex = 0;
    let currentScore = 0;
    let levelMistakes = 0;
    let lastOrderCooked = false;
    let plateItems = [];
    let customerMood = 'expectant';
    let chefMood = 'expectant';
    let feedback = null;
    let waitingForPhone = false;
    let celebrating = false;
    let eating = false;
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

    function getActiveLevel() {
      const p = profileStore.getState();
      return catalog.getLevel(p.activeLevelId || 1);
    }

    function getActiveScene() {
      const lv = getActiveLevel();
      return catalog.getScene(lv.sceneId);
    }

    function renderAll() {
      const profile = profileStore.getState();
      const level = catalog.getLevel(profile.activeLevelId || 1);
      const scene = catalog.getScene(level.sceneId);
      ui.render({
        profile,
        scene,
        level,
        currentScore,
        order: currentOrder,
        plateItems,
        customerMood,
        chefMood,
        feedback,
        waitingForPhone,
        celebrating,
        eating,
        cookingState: cookMachine ? cookMachine.getState() : null,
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

    function createRoundOrder(sceneId, modeId, level) {
      const turnIdx = sceneId === 'fancy' ? fancyTurnIndex++ : 0;
      return orderMod.generateOrder(sceneId, modeId, {
        previousSignature,
        fancyTurnIndex: turnIdx,
        orderProfile: level ? level.orderProfile : null,
      });
    }

    function startNewRound(opts) {
      const options = opts || {};
      roundToken.next();
      clearTimers();
      ui.cancelTransientAnimations();
      serveLock.release();
      celebrating = false;
      eating = false;
      lastOrderCooked = false;
      plateItems = [];
      feedback = null;
      customerMood = 'expectant';
      chefMood = 'expectant';

      if (options.resetLevelProgress) {
        currentScore = 0;
        levelMistakes = 0;
      }

      const profile = profileStore.getState();
      const level = catalog.getLevel(profile.activeLevelId || 1);
      const scene = catalog.getScene(level.sceneId);
      cookMachine = animator.createCookStepMachine(scene.id);

      if (options.triggerPhoneIfFancy && scene.requiresPhoneRing && profile.mode !== 'free') {
        waitingForPhone = true;
        currentOrder = null;
        renderAll();
        return;
      }

      waitingForPhone = false;
      currentOrder = createRoundOrder(scene.id, profile.mode, level);
      previousSignature = currentOrder.signature;
      renderAll();
      ui.triggerCustomerEnter();

      if (options.speak !== false && hasUnlockedAudio) {
        speakCurrentOrder();
      }
    }

    function handleAnswerPhone() {
      unlockAudioOnce();
      if (!waitingForPhone) return;
      const myToken = roundToken.current();
      audio.playPhoneRing();
      waitingForPhone = false;
      const profile = profileStore.getState();
      const level = getActiveLevel();
      const scene = catalog.getScene(level.sceneId);
      currentOrder = createRoundOrder(scene.id, profile.mode, level);
      previousSignature = currentOrder.signature;
      feedback = {
        type: 'info',
        en: 'Ring ring! Table for two, please!',
        zh: '爸爸 Bandit 和妈妈 Chilli 坐到餐桌边约会啦！',
      };
      renderAll();
      ui.triggerCustomerEnter();

      profileStore.recordWordsHeard(['table for two', 'please']);
      audio
        .speak({
          text: 'Ring ring! Table for two, please!',
          clips: ['dad_table_for_two'],
          voiceProfile: 'dad',
          rate: 0.92,
        })
        .then(() => {
          if (!roundToken.isValid(myToken)) return;
          if (!celebrating && !eating && currentOrder && currentOrder.sceneId === 'fancy') {
            feedback = null;
            renderAll();
            speakCurrentOrder();
          }
        });
    }

    function handleSelectLevel(levelId) {
      unlockAudioOnce();
      audio.stopVoice();
      if (!profileStore.setActiveLevel(levelId)) return;
      previousSignature = '';
      startNewRound({ triggerPhoneIfFancy: true, speak: true, resetLevelProgress: true });
    }

    function handleSwitchScene(sceneId) {
      const lv = catalog.LEVELS.find((l) => l.sceneId === sceneId && profileStore.isLevelUnlocked(l.id));
      if (lv) {
        handleSelectLevel(lv.id);
      }
    }

    function handleAddIngredient(ingId) {
      unlockAudioOnce();
      if (waitingForPhone || celebrating || eating || serveLock.isLocked()) return;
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
      ui.triggerChefReact();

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
      if (waitingForPhone || celebrating || eating || serveLock.isLocked()) return;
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
      if (waitingForPhone || celebrating || eating) return;

      // If already in the hands-on cooking step, tapping the Serve Bell advances it smoothly!
      if (cookMachine && cookMachine.getState().active) {
        handleCookStep();
        return;
      }

      if (!serveLock.acquire()) return;

      audio.playBell();
      const result = orderMod.evaluateServe(currentOrder, plateItems);
      const scene = getActiveScene();

      if (result.matched) {
        // Enter scene-specific 3-second hands-on cooking mini-mechanic before serving!
        cookMachine = animator.createCookStepMachine(scene.id);
        const cookState = cookMachine.start(result);
        chefMood = 'cooking';
        feedback = {
          type: 'info',
          en: cookState.config.hintEn,
          zh: cookState.config.hintZh,
        };
        renderAll();
        return;
      }

      // Gentle no-punishment feedback (NEVER clear plate!)
      levelMistakes += 1;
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

      const myToken = roundToken.current();
      setTimeout(() => {
        if (roundToken.isValid(myToken)) {
          serveLock.release();
        }
      }, 420);
    }

    function playCookingSfx(sceneId, step) {
      if (sceneId === 'bbq') {
        audio.playSaladToss();
      } else if (sceneId === 'pavlova') {
        if (step >= 3) audio.playSprinkles();
        else audio.playCreamPipe();
      } else if (sceneId === 'fancy') {
        if (step >= 2) audio.playBell();
        else audio.playSizzle();
      } else if (sceneId === 'takeaway') {
        if (step >= 3) audio.playBoxFold();
        else audio.playWokFlame();
      } else {
        audio.playPop(step);
      }
    }

    function handleCookStep() {
      unlockAudioOnce();
      if (!cookMachine || !cookMachine.getState().active) return;
      const state = cookMachine.advance();
      playCookingSfx(state.sceneId, state.step);
      ui.playCookStepFx(state.sceneId, state.step);
      ui.triggerChefReact();
      renderAll();

      if (state.completed) {
        lastOrderCooked = true;
        finishServeTheatre(state.pendingServeResult);
      }
    }

    function handleSkipCook() {
      unlockAudioOnce();
      if (!cookMachine || !cookMachine.getState().active) return;
      const state = cookMachine.skip();
      lastOrderCooked = false;
      audio.playBell();
      renderAll();
      finishServeTheatre(state.pendingServeResult);
    }

    function finishServeTheatre(result) {
      if (!result) {
        serveLock.release();
        return;
      }
      const myToken = roundToken.current();
      const profile = profileStore.getState();
      const level = getActiveLevel();
      const scene = catalog.getScene(level.sceneId);
      const wildDarkCuisine = animator.isWildDarkCuisine(profile.mode, plateItems);
      const orderWrongCount = (currentOrder && currentOrder.wrongServeCount) || 0;
      const cookedBonusEarned = lastOrderCooked;

      eating = true;
      chefMood = 'cheering';
      customerMood = 'happy';
      feedback = {
        type: 'info',
        en: 'Chomp! Chomp! Chomp!',
        zh: '咔嚓咔嚓大口吃掉啦！',
      };
      renderAll();

      // Play real Chomp-Chomp flying bites into customer's mouth!
      const eatenSnapshot = plateItems.slice();
      ui.playChompAnimation(eatenSnapshot, {
        onBite: (idx) => {
          if (roundToken.isValid(myToken)) {
            audio.playChomp(idx);
          }
        },
      }).then((animRes) => {
        if (!roundToken.isValid(myToken) || (animRes && animRes.cancelled)) {
          return;
        }
        eating = false;
        celebrating = true;
        plateItems = [];

        const scoreBreakdown = orderMod.calculateOrderScore({
          wrongServeCount: orderWrongCount,
          cooked: cookedBonusEarned,
          modeId: profile.mode,
        });
        currentScore += scoreBreakdown.total;
        ui.showScorePop(`+${scoreBreakdown.total}!`);

        const rewardWords = (currentOrder && currentOrder.speech && currentOrder.speech.words) || [];
        profileStore.awardOrderCompletion({
          dollarbucks: result.dollarbucks,
          sceneId: scene.id,
          words: [...rewardWords, 'thank you', 'yummy'],
          countAsOrder: true,
        });

        if (wildDarkCuisine) {
          const spicy = animator.buildDarkCuisineReaction();
          customerMood = spicy.customerMood;
          chefMood = 'happy';
          feedback = {
            type: 'success',
            en: spicy.en,
            zh: spicy.zh,
          };
          renderAll();
          audio.playSpicySteam();
          ui.playSpicyComedyFx();
          ui.playCelebrationFx({
            dollarbucks: result.dollarbucks,
            hearts: false,
            equippedFx: profile.equippedFx,
          });
          setTimeout(() => {
            if (roundToken.isValid(myToken)) audio.playCoin();
          }, 350);
          audio.speak({
            text: spicy.en,
            clips: spicy.voiceClips,
            rate: 0.95,
            voiceProfile: spicy.voiceProfile,
          });
        } else {
          customerMood = result.customerMood;
          chefMood = 'cheering';
          feedback = {
            type: 'success',
            en: result.messageEn,
            zh: result.messageZh,
            equation: result.additionEquation || '',
          };
          renderAll();

          if (scene.id === 'fancy' && result.status === 'exact') {
            audio.playKiss();
            ui.playCelebrationFx({
              dollarbucks: result.dollarbucks,
              hearts: true,
              equippedFx: profile.equippedFx,
            });
          } else {
            audio.playFanfare();
            ui.playCelebrationFx({
              dollarbucks: result.dollarbucks,
              hearts: result.customerMood === 'love',
              equippedFx: profile.equippedFx,
            });
          }

          setTimeout(() => {
            if (roundToken.isValid(myToken)) audio.playCoin();
          }, 280);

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
        }

        // Check level clear condition!
        if (currentScore >= level.targetScore) {
          const stars = orderMod.calculateLevelStars(levelMistakes, profile.mode);
          const clearInfo = profileStore.recordLevelCompletion(level.id, {
            score: currentScore,
            stars,
            bonusDollarbucks: level.bonusReward || 4,
          });
          renderAll();

          nextOrderTimer = setTimeout(() => {
            if (!roundToken.isValid(myToken)) return;
            audio.playFanfare();
            if (clearInfo.isGrandFinale) {
              ui.playCelebrationFx({ dollarbucks: level.bonusReward || 15, hearts: true });
            }
            audio.speak({
              text: 'Hooray! Wackadoo!',
              clips: ['child_hooray', 'child_wackadoo'],
              voiceProfile: 'child',
              rate: 0.96,
            });
            ui.openLevelClearModal({
              level,
              score: currentScore,
              stars,
              bonusDollarbucks: clearInfo.bonusDollarbucks,
              unlockedNextLevelId: clearInfo.unlockedNextLevelId,
              isGrandFinale: clearInfo.isGrandFinale,
            });
          }, 1500);
          return;
        }

        if (scene.hasFortuneCookieEgg && catalog.FORTUNE_COOKIES && catalog.FORTUNE_COOKIES.length > 0) {
          const cookie = catalog.FORTUNE_COOKIES[fortuneIndex % catalog.FORTUNE_COOKIES.length];
          fortuneIndex += 1;
          nextOrderTimer = setTimeout(() => {
            if (!roundToken.isValid(myToken)) return;
            ui.openFortuneCookie(cookie, false);
          }, 1600);
        } else {
          nextOrderTimer = setTimeout(() => {
            if (!roundToken.isValid(myToken)) return;
            ui.triggerCustomerExit();
            nextOrderTimer = setTimeout(() => {
              if (!roundToken.isValid(myToken)) return;
              startNewRound({ triggerPhoneIfFancy: false, speak: true });
            }, 460);
          }, 2100);
        }
      });
    }

    function handlePokeChef() {
      unlockAudioOnce();
      const scene = getActiveScene();
      const res = pokeCtrl.poke('chef', scene.chef);
      if (!res.accepted) return;
      audio.playPokeBoing();
      ui.triggerPokeAnim('chef', res.animClass);
      if (scene.id === 'pavlova') {
        profileStore.recordWordHeard('bonjour');
      }
      audio.speak({
        text: res.line.text,
        clips: res.line.clips,
        voiceProfile: res.line.voiceProfile,
        rate: 0.94,
      });
    }

    function handlePokeCustomer() {
      unlockAudioOnce();
      if (waitingForPhone) {
        handleAnswerPhone();
        return;
      }
      const scene = getActiveScene();
      let charId = (currentOrder && currentOrder.customer) || scene.customers[0] || 'bluey';
      if (charId === 'bandit_chilli') {
        charId = currentOrder && currentOrder.voiceProfile === 'mum' ? 'chilli' : 'bandit';
      }
      const res = pokeCtrl.poke('customer', charId);
      if (!res.accepted) return;
      audio.playPokeBoing();
      ui.triggerPokeAnim('customer', res.animClass);
      audio.speak({
        text: res.line.text,
        clips: res.line.clips,
        voiceProfile: res.line.voiceProfile,
        rate: 0.94,
      });
    }

    function handleTapWaterTap() {
      unlockAudioOnce();
      audio.playWaterSplash();
      ui.playWaterSplashFx();
      ui.triggerPokeAnim('chef', 'poke-jump');
      audio.speak({
        text: 'Wackadoo!',
        clips: ['child_wackadoo'],
        voiceProfile: 'child',
        rate: 0.96,
      });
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

    function handleSetUnlockAllLevels(enabled) {
      const updated = profileStore.setUnlockAllLevels(enabled);
      ui.openParentPanel(updated);
      renderAll();
    }

    function handleOpenLevelMap() {
      unlockAudioOnce();
      ui.openLevelMap(profileStore.getState());
    }

    function handleNextLevel(nextLevelId) {
      handleSelectLevel(nextLevelId);
    }

    function handleReplayLevel(levelId) {
      handleSelectLevel(levelId);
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
        startNewRound({ triggerPhoneIfFancy: false, speak: false, resetLevelProgress: true });
      }
      return res;
    }

    function handleResetToday() {
      const updated = profileStore.resetToday();
      ui.openParentPanel(updated);
      startNewRound({ triggerPhoneIfFancy: false, speak: false });
    }

    function handleResetAll() {
      const updated = profileStore.resetAll();
      audio.setBgmEnabled(updated.bgmEnabled);
      audio.setVoiceEnabled(updated.voiceEnabled);
      previousSignature = '';
      fancyTurnIndex = 0;
      fortuneIndex = 0;
      ui.openParentPanel(updated);
      startNewRound({ triggerPhoneIfFancy: false, speak: false, resetLevelProgress: true });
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
      onSelectLevel: handleSelectLevel,
      onOpenLevelMap: handleOpenLevelMap,
      onNextLevel: handleNextLevel,
      onReplayLevel: handleReplayLevel,
      onAddIngredient: handleAddIngredient,
      onRemovePlateItem: handleRemovePlateItem,
      onServe: handleServe,
      onCookStep: handleCookStep,
      onSkipCook: handleSkipCook,
      onAnswerPhone: handleAnswerPhone,
      onTapChef: handlePokeChef,
      onPokeChef: handlePokeChef,
      onPokeCustomer: handlePokeCustomer,
      onTapWaterTap: handleTapWaterTap,
      onReplayOrder: handleReplayOrder,
      onToggleBgm: handleToggleBgm,
      onOpenShop: handleOpenShop,
      onShopAction: handleShopAction,
      onOpenParent: handleOpenParent,
      onSetMode: handleSetMode,
      onSetAudio: handleSetAudio,
      onSetUnlockAllLevels: handleSetUnlockAllLevels,
      onExportProfile: handleExportProfile,
      onImportProfile: handleImportProfile,
      onResetToday: handleResetToday,
      onResetAll: handleResetAll,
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
