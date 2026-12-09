(function (root) {
  'use strict';

  function createUI(container, handlers) {
    const catalog = root.BlueyCatalog;
    const scenes = root.BlueyScenes;
    const animator = root.BlueyAnimator;
    const cb = handlers || {};

    let parentHoldTimer = null;
    let parentHoldRaf = null;
    let parentHoldStart = 0;
    const PARENT_HOLD_MS = 1200;

    let dragState = null;
    const managedTimers = new Map();
    const chompTimers = new Set();
    let activeChompResolve = null;

    function scheduleManagedTimer(key, fn, delayMs) {
      if (managedTimers.has(key)) {
        clearTimeout(managedTimers.get(key));
        managedTimers.delete(key);
      }
      const id = setTimeout(() => {
        managedTimers.delete(key);
        fn();
      }, delayMs);
      managedTimers.set(key, id);
      return id;
    }

    function cancelTransientAnimations() {
      for (const id of managedTimers.values()) {
        clearTimeout(id);
      }
      managedTimers.clear();
      for (const id of chompTimers) {
        clearTimeout(id);
      }
      chompTimers.clear();
      if (activeChompResolve) {
        const res = activeChompResolve;
        activeChompResolve = null;
        res({ cancelled: true });
      }
      const vessel = container.querySelector('#vesselZone');
      if (vessel) vessel.classList.remove('plate-slide-serve');
      const customerSlot = container.querySelector('#customerSlot');
      if (customerSlot) {
        customerSlot.classList.remove(
          'char-chomp-bounce',
          'spicy-blush-shake',
          'poke-jump',
          'poke-spin',
          'poke-wiggle-tongue',
          'walk-bounce-out'
        );
      }
      const chefSlot = container.querySelector('#chefSlot');
      if (chefSlot) {
        chefSlot.classList.remove('poke-jump', 'poke-spin', 'poke-wiggle-tongue', 'chef-lean-cheer');
      }
      const fxLayer = container.querySelector('#fxLayer');
      if (fxLayer) {
        fxLayer.querySelectorAll('.flying-bite, .fx-crumb').forEach((n) => n.remove());
      }
    }

    function buildShell() {
      container.innerHTML = `
        <div class="bistro-app" id="bistroApp">
          <!-- Top Bar -->
          <header class="top-bar">
            <div class="brand-and-scenes level-hud-row">
              <button class="pill-btn map-open-btn" id="levelMapBtn" type="button" aria-label="Open 16-Level Map">
                <span class="map-ico">🗺️</span>
                <span>闯关地图</span>
              </button>
              <div class="level-progress-hud" id="levelProgressHud">
                <div class="level-hud-top">
                  <span class="level-badge" id="levelBadgeText">L1</span>
                  <span class="level-name" id="levelNameText">Bingo 的第一碗沙拉</span>
                  <span class="level-score-text" id="levelScoreText">0 / 30 ⭐</span>
                </div>
                <div class="level-bar-track">
                  <div class="level-bar-fill" id="levelBarFill" style="width:0%"></div>
                </div>
                <div class="score-pop-layer" id="scorePopLayer"></div>
              </div>
            </div>
            <div class="top-actions">
              <button class="pill-btn mode-pill" id="modeBadgeBtn" type="button" title="当前学习档位（长按家长按钮切换）"></button>
              <button class="icon-btn book-btn" id="pictureBookBtn" type="button" aria-label="Menu Picture Book" title="我的美食点读册">
                <svg viewBox="0 0 28 28" width="22" height="22">
                  <path d="M4 7c0-1.1.9-2 2-2h6c1.5 0 2 .9 2 2v16c0-1.1-.9-2-2-2H6c-1.1 0-2-.9-2-2V7z" fill="currentColor" opacity="0.9"/>
                  <path d="M24 7c0-1.1-.9-2-2-2h-6c-1.5 0-2 .9-2 2v16c0-1.1.9-2 2-2h6c1.1 0 2-.9 2-2V7z" fill="currentColor" opacity="0.72"/>
                </svg>
              </button>
              <button class="pill-btn coin-jar-btn" id="coinJarBtn" type="button" aria-label="Dollarbucks Shop">
                <span class="coin-icon">${scenes.renderDollarbuckSvg()}</span>
                <span class="coin-count" id="coinCount">0</span>
                <span class="shop-dot" id="shopDot" hidden></span>
              </button>
              <button class="icon-btn bgm-btn" id="bgmBtn" type="button" aria-label="Toggle Music" title="音乐开关">
                <svg viewBox="0 0 28 28" width="22" height="22"><path d="M11 20a3 3 0 1 1-2-2.83V8l12-2v9.17A3 3 0 1 1 19 18v-7.5l-8 1.33V20z" fill="currentColor"/></svg>
              </button>
              <button class="icon-btn parent-btn" id="parentBtn" type="button" aria-label="Hold 1.2s for Parents" title="长按 1.2 秒进入家长面板">
                <svg class="hold-ring" viewBox="0 0 44 44">
                  <circle class="hold-ring-bg" cx="22" cy="22" r="19"/>
                  <circle class="hold-ring-fg" id="parentHoldCircle" cx="22" cy="22" r="19"/>
                </svg>
                <span class="parent-icon">⚙</span>
              </button>
            </div>
          </header>

          <!-- Main Illustrated Stage -->
          <main class="kitchen-stage" id="kitchenStage">
            <div class="scene-bg-layer" id="sceneBgLayer"></div>

            <!-- Speech Bubble -->
            <div class="speech-area" id="speechArea"></div>

            <!-- Characters Layer -->
            <div class="characters-layer">
              <button class="char-slot chef-slot" id="chefSlot" type="button" aria-label="Chef Character"></button>
              <button class="char-slot customer-slot" id="customerSlot" type="button" aria-label="Replay Customer Order"></button>
              <div class="char-slot cheer-slot" id="cheerSlot" hidden></div>
            </div>

            <!-- Fancy Restaurant Opening Toy Phone -->
            <button class="toy-phone-btn" id="toyPhoneBtn" type="button" hidden aria-label="Answer Toy Phone">
              ${scenes.renderToyPhoneSvg()}
              <span class="phone-callout">Ring ring! 点一下接电话</span>
            </button>

            <!-- Takeaway Mischievous Water Tap Easter Egg (S01E14) -->
            <button class="water-tap-btn" id="waterTapBtn" type="button" hidden aria-label="Mischievous Water Tap" title="点一下调皮小水龙头！">
              ${scenes.renderWaterTapSvg()}
            </button>

            <!-- Table Foreground: Serving Vessel + Hands-On Cooking Gadget + Serve Bell -->
            <div class="table-workspace">
              <div class="vessel-zone" id="vesselZone" aria-label="Dish Drop Zone">
                <div class="vessel-art" id="vesselArt"></div>
                <div class="plate-items-layer" id="plateItemsLayer"></div>
                <div class="cream-mound-layer" id="creamMoundLayer"></div>
                <div class="cook-gadget-wrap" id="cookGadgetWrap" hidden></div>
                <div class="plate-total-badge" id="plateTotalBadge" hidden>0</div>
                <div class="count-toast-layer" id="countToastLayer"></div>
              </div>

              <button class="serve-bell-btn" id="serveBellBtn" type="button" aria-label="Serve Dish">
                ${scenes.renderServeBellSvg()}
                <span class="serve-label">Ding! 上菜</span>
              </button>
            </div>

            <!-- FX Overlay for flying Dollarbucks & Hearts -->
            <div class="fx-layer" id="fxLayer" aria-hidden="true"></div>
          </main>

          <!-- Bottom Ingredient Shelf -->
          <section class="ingredient-shelf-wrap" aria-label="Ingredients">
            <div class="ingredient-shelf" id="ingredientShelf"></div>
          </section>

          <!-- Drag Ghost -->
          <div class="drag-ghost" id="dragGhost" hidden></div>

          <!-- Shop / Unlockables Modal -->
          <div class="modal-backdrop" id="shopModal" hidden>
            <div class="modal-card shop-card" role="dialog" aria-modal="true" aria-label="Bistro Shop">
              <div class="modal-header">
                <div class="modal-title-group">
                  <h2>帽帽与装饰贴纸屋</h2>
                  <span class="modal-sub">用 Dollarbucks 解锁布鲁伊餐厅装扮！</span>
                </div>
                <button class="close-btn" id="closeShopBtn" type="button" aria-label="Close">✕</button>
              </div>
              <div class="shop-balance">
                ${scenes.renderDollarbuckSvg()}
                <span id="shopBalanceText">0 Dollarbucks</span>
              </div>
              <div class="shop-grid" id="shopGrid"></div>
            </div>
          </div>

          <!-- Menu Picture Book Modal ("我的美食点读册") -->
          <div class="modal-backdrop" id="pictureBookModal" hidden>
            <div class="modal-card book-card" role="dialog" aria-modal="true" aria-label="Menu Picture Book">
              <div class="modal-header">
                <div class="modal-title-group">
                  <h2>我的美食点读册 · Picture Book</h2>
                  <span class="modal-sub">点任意角色或美食卡片，随时听英语磨耳朵！</span>
                </div>
                <button class="close-btn" id="closeBookBtn" type="button" aria-label="Close">✕</button>
              </div>
              <div class="book-body" id="pictureBookBody"></div>
            </div>
          </div>

          <!-- Takeaway Fortune Cookie Parent-Child Easter Egg Modal -->
          <div class="modal-backdrop" id="fortuneModal" hidden>
            <div class="modal-card fortune-card" role="dialog" aria-modal="true" aria-label="Fortune Cookie">
              <div class="fortune-content" id="fortuneContent"></div>
            </div>
          </div>

          <!-- 16-Level Adventure Map Modal -->
          <div class="modal-backdrop" id="levelMapModal" hidden>
            <div class="modal-card map-card" role="dialog" aria-modal="true" aria-label="16-Level Adventure Map">
              <div class="modal-header">
                <div class="modal-title-group">
                  <h2>布鲁伊 16 关美食大冒险</h2>
                  <span class="modal-sub" id="mapSummarySub">4 大主题厨房 · 集满星星解锁新关卡！</span>
                </div>
                <button class="close-btn" id="closeMapBtn" type="button" aria-label="Close">✕</button>
              </div>
              <div class="map-body" id="levelMapBody"></div>
            </div>
          </div>

          <!-- Level Clear / Grand Finale Celebration Modal -->
          <div class="modal-backdrop" id="levelClearModal" hidden>
            <div class="modal-card clear-card" role="dialog" aria-modal="true" aria-label="Level Complete">
              <div class="clear-content" id="levelClearContent"></div>
            </div>
          </div>

          <!-- Parent Panel Modal -->
          <div class="modal-backdrop" id="parentModal" hidden>
            <div class="modal-card parent-card" role="dialog" aria-modal="true" aria-label="Parent Panel">
              <div class="modal-header">
                <div class="modal-title-group">
                  <h2>家长控制与今日战报</h2>
                  <span class="modal-sub">离线存档键：bluey-bistro-v1</span>
                </div>
                <button class="close-btn" id="closeParentBtn" type="button" aria-label="Close">✕</button>
              </div>

              <div class="parent-body">
                <section class="parent-section">
                  <h3>1. 学习档位</h3>
                  <div class="mode-selector" id="modeSelector"></div>
                </section>

                <section class="parent-section">
                  <h3>2. 声音与关卡解锁</h3>
                  <div class="audio-toggles">
                    <label class="toggle-chip">
                      <input type="checkbox" id="parentBgmToggle"/>
                      <span>轻快背景音乐（BGM）</span>
                    </label>
                    <label class="toggle-chip">
                      <input type="checkbox" id="parentVoiceToggle"/>
                      <span>英语语音播报</span>
                    </label>
                    <label class="toggle-chip">
                      <input type="checkbox" id="parentUnlockAllToggle"/>
                      <span>一键解锁全部 16 关</span>
                    </label>
                  </div>
                </section>

                <section class="parent-section">
                  <h3>3. 今日战报 (<span id="reportDate"></span>)</h3>
                  <div class="stats-row" id="todayStatsRow"></div>
                  <div class="words-heard-wrap">
                    <div class="words-label">今日听过的英语词：</div>
                    <div class="words-chips" id="wordsHeardChips"></div>
                  </div>
                </section>

                <section class="parent-section">
                  <h3>4. 进度备份与导入（JSON）</h3>
                  <textarea class="json-box" id="profileJsonBox" rows="4" spellcheck="false" placeholder="点击「导出 JSON」查看当前进度，或粘贴 JSON 后点击「导入」"></textarea>
                  <div class="json-actions">
                    <button class="action-btn secondary" id="exportJsonBtn" type="button">导出 JSON</button>
                    <button class="action-btn primary" id="importJsonBtn" type="button">导入 JSON</button>
                    <button class="action-btn danger-soft" id="resetTodayBtn" type="button">清空今日战报</button>
                    <button class="action-btn danger-solid" id="resetAllBtn" type="button">清空全部进度</button>
                  </div>
                  <div class="json-status" id="jsonStatus"></div>
                </section>
              </div>
            </div>
          </div>
        </div>
      `;

      bindStaticEvents();
    }

    function bindStaticEvents() {
      const bgmBtn = container.querySelector('#bgmBtn');
      const bookBtn = container.querySelector('#pictureBookBtn');
      const levelMapBtn = container.querySelector('#levelMapBtn');
      const coinJarBtn = container.querySelector('#coinJarBtn');
      const closeShopBtn = container.querySelector('#closeShopBtn');
      const closeBookBtn = container.querySelector('#closeBookBtn');
      const closeMapBtn = container.querySelector('#closeMapBtn');
      const closeParentBtn = container.querySelector('#closeParentBtn');
      const serveBellBtn = container.querySelector('#serveBellBtn');
      const toyPhoneBtn = container.querySelector('#toyPhoneBtn');
      const waterTapBtn = container.querySelector('#waterTapBtn');
      const chefSlot = container.querySelector('#chefSlot');
      const customerSlot = container.querySelector('#customerSlot');
      const vesselZone = container.querySelector('#vesselZone');
      const parentBtn = container.querySelector('#parentBtn');
      const sceneBgLayer = container.querySelector('#sceneBgLayer');

      waterTapBtn.addEventListener('click', () => cb.onTapWaterTap && cb.onTapWaterTap());
      levelMapBtn.addEventListener('click', () => cb.onOpenLevelMap && cb.onOpenLevelMap());
      closeMapBtn.addEventListener('click', () => hideModal('#levelMapModal'));
      container.querySelector('#levelMapModal').addEventListener('click', (e) => {
        if (e.target.id === 'levelMapModal') hideModal('#levelMapModal');
      });

      // Swirl gesture on vesselZone for BBQ salad tossing (pointerId-locked + 180ms throttle + window fallback)
      const swirlGuard = animator.createSwirlGuard({ thresholdPx: 75, throttleMs: 180 });
      vesselZone.addEventListener('pointerdown', (e) => {
        if (!vesselZone.classList.contains('swirl-active')) return;
        swirlGuard.start(e.pointerId, e.clientX, e.clientY);
        try {
          if (typeof vesselZone.setPointerCapture === 'function') {
            vesselZone.setPointerCapture(e.pointerId);
          }
        } catch (_err) {
          // ignore if capture rejected on synthetic events
        }
      });
      vesselZone.addEventListener('pointermove', (e) => {
        if (!vesselZone.classList.contains('swirl-active')) return;
        const stepRes = swirlGuard.move(e.pointerId, e.clientX, e.clientY);
        if (stepRes.triggered) {
          cb.onCookStep && cb.onCookStep();
        }
      });
      const endSwirl = (e) => {
        if (!e) {
          swirlGuard.reset();
          return;
        }
        swirlGuard.end(e.pointerId);
      };
      vesselZone.addEventListener('pointerup', endSwirl);
      vesselZone.addEventListener('pointercancel', endSwirl);
      if (typeof window !== 'undefined') {
        window.addEventListener('pointerup', endSwirl);
        window.addEventListener('pointercancel', endSwirl);
      }

      bgmBtn.addEventListener('click', () => cb.onToggleBgm && cb.onToggleBgm());
      bookBtn.addEventListener('click', () => cb.onOpenPictureBook && cb.onOpenPictureBook());
      coinJarBtn.addEventListener('click', () => cb.onOpenShop && cb.onOpenShop());
      closeShopBtn.addEventListener('click', () => hideModal('#shopModal'));
      closeBookBtn.addEventListener('click', () => hideModal('#pictureBookModal'));
      closeParentBtn.addEventListener('click', () => hideModal('#parentModal'));

      container.querySelector('#shopModal').addEventListener('click', (e) => {
        if (e.target.id === 'shopModal') hideModal('#shopModal');
      });
      container.querySelector('#pictureBookModal').addEventListener('click', (e) => {
        if (e.target.id === 'pictureBookModal') hideModal('#pictureBookModal');
      });
      container.querySelector('#parentModal').addEventListener('click', (e) => {
        if (e.target.id === 'parentModal') hideModal('#parentModal');
      });

      // Delegated click handler for interactive unlocked background stickers
      sceneBgLayer.addEventListener('click', (e) => {
        const target = e.target.closest && e.target.closest('.interactive-sticker');
        if (!target) return;
        const stickerId = target.getAttribute('data-sticker');
        if (!stickerId) return;
        target.classList.remove('sticker-boing');
        void target.getBoundingClientRect();
        target.classList.add('sticker-boing');
        spawnStickerSparkles(e.clientX, e.clientY, stickerId);
        cb.onTapSticker && cb.onTapSticker(stickerId);
      });

      serveBellBtn.addEventListener('click', () => {
        serveBellBtn.classList.remove('bell-ringing');
        void serveBellBtn.offsetWidth;
        serveBellBtn.classList.add('bell-ringing');
        cb.onServe && cb.onServe();
      });

      toyPhoneBtn.addEventListener('click', () => cb.onAnswerPhone && cb.onAnswerPhone());
      chefSlot.addEventListener('click', () => cb.onPokeChef && cb.onPokeChef());
      customerSlot.addEventListener('click', () => cb.onPokeCustomer && cb.onPokeCustomer());

      // 1.2s Long-Press Parent Gate
      const circle = container.querySelector('#parentHoldCircle');
      const circumference = 2 * Math.PI * 19;
      circle.style.strokeDasharray = `${circumference}`;
      circle.style.strokeDashoffset = `${circumference}`;

      function cancelParentHold() {
        if (parentHoldTimer) {
          clearTimeout(parentHoldTimer);
          parentHoldTimer = null;
        }
        if (parentHoldRaf) {
          cancelAnimationFrame(parentHoldRaf);
          parentHoldRaf = null;
        }
        parentBtn.classList.remove('holding');
        circle.style.strokeDashoffset = `${circumference}`;
      }

      function startParentHold(e) {
        e.preventDefault();
        cancelParentHold();
        parentBtn.classList.add('holding');
        parentHoldStart = performance.now();

        const tick = (now) => {
          const progress = Math.min(1, (now - parentHoldStart) / PARENT_HOLD_MS);
          circle.style.strokeDashoffset = `${circumference * (1 - progress)}`;
          if (progress < 1 && parentHoldTimer) {
            parentHoldRaf = requestAnimationFrame(tick);
          }
        };
        parentHoldRaf = requestAnimationFrame(tick);

        parentHoldTimer = setTimeout(() => {
          cancelParentHold();
          cb.onOpenParent && cb.onOpenParent();
        }, PARENT_HOLD_MS);
      }

      parentBtn.addEventListener('pointerdown', startParentHold);
      parentBtn.addEventListener('pointerup', cancelParentHold);
      parentBtn.addEventListener('pointerleave', cancelParentHold);
      parentBtn.addEventListener('pointercancel', cancelParentHold);

      // Parent modal controls
      container.querySelector('#parentBgmToggle').addEventListener('change', (e) => {
        cb.onSetAudio && cb.onSetAudio({ bgmEnabled: e.target.checked });
      });
      container.querySelector('#parentVoiceToggle').addEventListener('change', (e) => {
        cb.onSetAudio && cb.onSetAudio({ voiceEnabled: e.target.checked });
      });
      container.querySelector('#parentUnlockAllToggle').addEventListener('change', (e) => {
        cb.onSetUnlockAllLevels && cb.onSetUnlockAllLevels(e.target.checked);
      });
      container.querySelector('#exportJsonBtn').addEventListener('click', () => {
        if (!cb.onExportProfile) return;
        const json = cb.onExportProfile();
        const box = container.querySelector('#profileJsonBox');
        box.value = json;
        box.select();
        setJsonStatus('已导出最新存档 JSON，可复制保存。', false);
      });
      container.querySelector('#importJsonBtn').addEventListener('click', () => {
        if (!cb.onImportProfile) return;
        const box = container.querySelector('#profileJsonBox');
        const res = cb.onImportProfile(box.value);
        if (res && res.ok) {
          setJsonStatus('导入成功！进度已恢复。', false);
        } else {
          setJsonStatus(`导入失败（原存档已保留）：${(res && res.error) || '格式错误'}`, true);
        }
      });
      container.querySelector('#resetTodayBtn').addEventListener('click', () => {
        cb.onResetToday && cb.onResetToday();
        setJsonStatus('今日战报已清零。', false);
      });

      let confirmResetAllTimer = null;
      let armedResetAll = false;
      const resetAllBtn = container.querySelector('#resetAllBtn');
      resetAllBtn.addEventListener('click', () => {
        if (!armedResetAll) {
          armedResetAll = true;
          resetAllBtn.textContent = '再点一次确认清空！';
          setJsonStatus('注意：再点一次将清空全部金币、关卡进度与解锁记录！', true);
          confirmResetAllTimer = setTimeout(() => {
            armedResetAll = false;
            resetAllBtn.textContent = '清空全部进度';
          }, 4000);
          return;
        }
        if (confirmResetAllTimer) clearTimeout(confirmResetAllTimer);
        armedResetAll = false;
        resetAllBtn.textContent = '清空全部进度';
        cb.onResetAll && cb.onResetAll();
        setJsonStatus('已清空全部记录，恢复到第 1 关和 0 Dollarbucks！', false);
      });
    }

    function setJsonStatus(msg, isError) {
      const el = container.querySelector('#jsonStatus');
      if (!el) return;
      el.textContent = msg || '';
      el.className = isError ? 'json-status error' : 'json-status ok';
    }

    function showModal(selector) {
      const el = container.querySelector(selector);
      if (el) el.hidden = false;
    }

    function hideModal(selector) {
      const el = container.querySelector(selector);
      if (el) el.hidden = true;
    }

    function render(viewState) {
      const {
        profile,
        scene,
        level,
        currentScore,
        order,
        plateItems,
        customerMood,
        chefMood,
        feedback,
        waitingForPhone,
        celebrating,
        cookingState,
        eating,
      } = viewState;

      // 1. Level HUD & Target Score Progress Bar
      const activeLevel = level || catalog.getLevel(profile.activeLevelId || 1);
      const scoreVal = Math.max(0, Math.floor(currentScore || 0));
      const pct = Math.min(100, Math.round((scoreVal / Math.max(1, activeLevel.targetScore)) * 100));
      const badgeEl = container.querySelector('#levelBadgeText');
      if (badgeEl) {
        badgeEl.textContent = `L${activeLevel.id}${activeLevel.isChapterBoss ? ' 👑' : ''}`;
        badgeEl.style.background = scene.accent;
      }
      const nameEl = container.querySelector('#levelNameText');
      if (nameEl) nameEl.textContent = activeLevel.titleZh;
      const scoreEl = container.querySelector('#levelScoreText');
      if (scoreEl) scoreEl.textContent = `${scoreVal} / ${activeLevel.targetScore} ⭐`;
      const fillEl = container.querySelector('#levelBarFill');
      if (fillEl) {
        fillEl.style.width = `${pct}%`;
        fillEl.style.background = scene.accent;
      }

      // 2. Mode pill, Dollarbucks, BGM button
      const modeInfo = catalog.getMode(profile.mode);
      const modeBtn = container.querySelector('#modeBadgeBtn');
      modeBtn.textContent = modeInfo.labelZh;

      container.querySelector('#coinCount').textContent = String(profile.dollarbucks);
      const canAffordNew = catalog.UNLOCKABLES.some(
        (item) => !profile.unlockedIds.includes(item.id) && profile.dollarbucks >= item.cost
      );
      container.querySelector('#shopDot').hidden = !canAffordNew;

      const bgmBtn = container.querySelector('#bgmBtn');
      bgmBtn.classList.toggle('muted', !profile.bgmEnabled);

      // 3. Background + Stickers
      container.querySelector('#sceneBgLayer').innerHTML = scenes.renderSceneBackgroundSvg(
        scene.id,
        profile.activeStickers
      );

      // 4. Characters
      const chefSlot = container.querySelector('#chefSlot');
      const hasBanditArt = Boolean(root.ART_DATA && root.ART_DATA.char_bandit_happy);
      const chefHat =
        scene.id === 'pavlova' && profile.equippedHat === 'hat_classic'
          ? hasBanditArt
            ? ''
            : 'hat_french'
          : profile.equippedHat;
      chefSlot.innerHTML = `
        <div class="char-wrap">${scenes.renderCharacterSvg(scene.chef, {
          mood: chefMood || 'expectant',
          withApron: true,
          hatId: chefHat,
        })}</div>`;

      const customerSlot = container.querySelector('#customerSlot');
      if (waitingForPhone) {
        customerSlot.innerHTML = '';
        customerSlot.style.visibility = 'hidden';
      } else {
        customerSlot.style.visibility = 'visible';
        if (order && order.customer === 'bandit_chilli') {
          customerSlot.innerHTML = `
            <div class="couple-wrap">
              <div class="char-wrap couple-left">${scenes.renderCharacterSvg('bandit', {
                mood: customerMood || 'expectant',
              })}</div>
              <div class="char-wrap couple-right">${scenes.renderCharacterSvg('chilli', {
                mood: customerMood || 'expectant',
                flip: true,
              })}</div>
            </div>`;
        } else {
          const cid = (order && order.customer) || scene.customers[0] || 'bluey';
          customerSlot.innerHTML = `
            <div class="char-wrap">${scenes.renderCharacterSvg(cid, {
              mood: customerMood || 'expectant',
              flip: true,
            })}</div>`;
        }
      }

      const cheerSlot = container.querySelector('#cheerSlot');
      if (celebrating && scene.id === 'fancy') {
        cheerSlot.hidden = false;
        cheerSlot.innerHTML = `
          <div class="char-wrap cheer-bluey">${scenes.renderCharacterSvg('bluey', {
            mood: 'cheering',
          })}</div>`;
      } else {
        cheerSlot.hidden = true;
        cheerSlot.innerHTML = '';
      }

      // 5. Toy Phone (Fancy) & Mischievous Water Tap (Takeaway)
      const phoneBtn = container.querySelector('#toyPhoneBtn');
      phoneBtn.hidden = !waitingForPhone;

      const tapBtn = container.querySelector('#waterTapBtn');
      tapBtn.hidden = scene.id !== 'takeaway';

      // 6. Speech Bubble
      renderSpeechBubble(viewState);

      // 7. Serving Vessel, Plate Items & Hands-On Cooking Gadget
      container.querySelector('#vesselArt').innerHTML = scenes.renderVesselSvg(scene.vessel);
      renderPlateItems(plateItems, order, scene.vessel);
      renderCookGadget(cookingState);

      const vesselZone = container.querySelector('#vesselZone');
      vesselZone.classList.toggle(
        'swirl-active',
        Boolean(cookingState && cookingState.active && cookingState.config && cookingState.config.supportsSwirl)
      );

      const badge = container.querySelector('#plateTotalBadge');
      badge.hidden = plateItems.length === 0 || Boolean(cookingState && cookingState.active) || Boolean(eating);
      badge.textContent = String(plateItems.length);

      const serveBtn = container.querySelector('#serveBellBtn');
      const isCooking = Boolean(cookingState && cookingState.active);
      serveBtn.disabled = Boolean(waitingForPhone || celebrating || eating);
      serveBtn.classList.toggle('ready-pulse', !waitingForPhone && !celebrating && !eating && plateItems.length > 0);
      const serveLabel = serveBtn.querySelector('.serve-label');
      if (serveLabel) {
        serveLabel.textContent = isCooking ? '点我帮忙做！' : 'Ding! 上菜';
      }

      // 8. Bottom Ingredient Shelf
      renderShelf(scene, plateItems, order, waitingForPhone || celebrating || isCooking || eating);
    }

    function renderCookGadget(cookingState) {
      const wrap = container.querySelector('#cookGadgetWrap');
      const creamLayer = container.querySelector('#creamMoundLayer');
      if (!wrap) return;
      if (!cookingState || !cookingState.active) {
        wrap.hidden = true;
        wrap.innerHTML = '';
        if (creamLayer && (!cookingState || !cookingState.completed || cookingState.sceneId !== 'pavlova')) {
          creamLayer.innerHTML = '';
        }
        return;
      }

      // Render growing cream layers for Pavlova piping
      if (creamLayer) {
        if (cookingState.sceneId === 'pavlova' && cookingState.step > 0) {
          const layers = Math.min(2, cookingState.step);
          creamLayer.innerHTML = `
            <div class="piped-cream-stack level-${layers}">
              ${Array.from({ length: layers })
                .map((_, i) => `<div class="cream-swirl-ring ring-${i + 1}"></div>`)
                .join('')}
            </div>`;
        } else {
          creamLayer.innerHTML = '';
        }
      }

      const cfg = cookingState.config;
      const pct = Math.round((cookingState.step / cookingState.stepsRequired) * 100);
      const isCloche = cookingState.sceneId === 'fancy';
      const isWok = cookingState.sceneId === 'takeaway';

      wrap.hidden = false;
      wrap.innerHTML = `
        <div class="cook-hud-pill">
          <span class="cook-hud-title">${cookingState.currentStepLabel}</span>
          <span class="cook-hud-dots">${Array.from({ length: cookingState.stepsRequired })
            .map((_, idx) => `<span class="cook-dot ${idx < cookingState.step ? 'done' : ''}"></span>`)
            .join('')}</span>
        </div>
        <button class="cook-action-btn ${isCloche ? 'is-cloche' : ''} ${isWok ? 'is-wok' : ''}" id="cookActionBtn" type="button" aria-label="${cfg.titleZh}">
          ${scenes.renderCookingPropSvg(cookingState.propKey, cookingState.step)}
        </button>
        <div class="cook-sub-bar">
          <div class="cook-progress-track"><div class="cook-progress-fill" style="width:${pct}%"></div></div>
          <button class="cook-skip-btn" id="skipCookBtn" type="button">直接上菜 →</button>
        </div>
      `;

      const actionBtn = wrap.querySelector('#cookActionBtn');
      const skipBtn = wrap.querySelector('#skipCookBtn');

      let holdTimer = null;
      let holdTriggered = false;
      if (cfg.supportsHold) {
        actionBtn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          holdTriggered = false;
          holdTimer = setTimeout(() => {
            holdTimer = null;
            holdTriggered = true;
            cb.onCookStep && cb.onCookStep();
          }, 360);
        });
        const cancelHold = () => {
          if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
          }
        };
        actionBtn.addEventListener('pointerup', cancelHold);
        actionBtn.addEventListener('pointerleave', cancelHold);
        actionBtn.addEventListener('pointercancel', cancelHold);
      }

      actionBtn.addEventListener('click', () => {
        if (holdTriggered) {
          holdTriggered = false;
          return;
        }
        cb.onCookStep && cb.onCookStep();
      });

      skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cb.onSkipCook && cb.onSkipCook();
      });
    }

    function renderSpeechBubble(viewState) {
      const { profile, order, feedback, waitingForPhone, scene } = viewState;
      const area = container.querySelector('#speechArea');

      if (waitingForPhone) {
        area.innerHTML = `
          <div class="speech-bubble phone-bubble">
            <div class="bubble-main-text">📞 叮铃铃！点一下桌上的玩具电话接单吧！</div>
            <div class="bubble-sub-text">Tap the toy phone to welcome Bandit &amp; Chilli!</div>
          </div>`;
        return;
      }

      if (!order) {
        area.innerHTML = '';
        return;
      }

      const mode = catalog.getMode(profile.mode);
      const isFree = mode.id === 'free';
      let itemsHtml = '';

      if (!isFree && order.items && order.items.length > 0) {
        const showNums = mode.showNumbers || order.wrongServeCount >= 2;
        const showDots = mode.showDots || order.wrongServeCount >= 2;

        itemsHtml = `
          <div class="order-visual-list">
            ${order.items
              .map((it) => {
                const ing = catalog.getIngredient(it.ingredientId);
                const dots = showDots
                  ? `<span class="order-dots">${Array.from({ length: it.count })
                      .map(() => `<span class="dot" style="background:${ing ? ing.hex : '#F4A261'}"></span>`)
                      .join('')}</span>`
                  : `<span class="listen-cue" title="听一听英文数量">👂</span>`;
                const numBadge = showNums ? `<span class="order-num">${it.count}</span>` : '';
                return `
                  <div class="order-chip">
                    <span class="order-chip-icon">${scenes.renderIngredientSvg(it.ingredientId, 'small')}</span>
                    <div class="order-chip-meta">
                      ${numBadge}
                      ${dots}
                    </div>
                  </div>`;
              })
              .join('<span class="order-plus">+</span>')}
          </div>`;
      } else if (isFree) {
        itemsHtml = `
          <div class="free-play-banner">
            <span>自由混搭模式！随便放食材，按铃看爸爸试吃！</span>
          </div>`;
      }

      const speakerTag =
        scene.id === 'fancy' && order.speakerId && !feedback
          ? `<span class="speaker-pill ${order.voiceProfile === 'mum' ? 'is-mum' : 'is-dad'}">${
              order.voiceProfile === 'mum' ? 'Chilli' : 'Bandit'
            }</span>`
          : '';

      const feedbackHtml = feedback
        ? `<div class="feedback-line ${feedback.type || ''}">
             <strong>${feedback.en || ''}</strong>
             ${feedback.equation ? `<span class="eq-pill">${feedback.equation}</span>` : ''}
             ${feedback.zh ? `<span class="fb-zh">${feedback.zh}</span>` : ''}
           </div>`
        : `<div class="order-english-line">${speakerTag}${order.speech ? order.speech.text : ''}</div>`;

      const frenchBtn =
        scene.id === 'pavlova'
          ? `<button class="mini-bonjour-btn" id="bonjourChipBtn" type="button" title="听爸爸说 Bonjour!">🇫🇷 Bonjour!</button>`
          : '';

      area.innerHTML = `
        <div class="speech-bubble ${feedback && feedback.type === 'success' ? 'celebrate-bubble' : ''}">
          <button class="replay-voice-btn" id="replayVoiceBtn" type="button" aria-label="Replay Order Voice" title="再听一遍">
            <svg viewBox="0 0 28 28" width="22" height="22">
              <path d="M5 11h5l6-5v16l-6-5H5z" fill="currentColor"/>
              <path d="M19 9.5a6 6 0 0 1 0 9M22 6.5a10 10 0 0 1 0 15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
            </svg>
          </button>
          <div class="bubble-content">
            ${itemsHtml}
            ${feedbackHtml}
          </div>
          ${frenchBtn}
        </div>`;

      const replayBtn = area.querySelector('#replayVoiceBtn');
      if (replayBtn) {
        replayBtn.addEventListener('click', () => cb.onReplayOrder && cb.onReplayOrder());
      }
      const bonjourBtn = area.querySelector('#bonjourChipBtn');
      if (bonjourBtn) {
        bonjourBtn.addEventListener('click', () => cb.onTapChef && cb.onTapChef());
      }
    }

    function renderPlateItems(plateItems, order, vesselType) {
      const layer = container.querySelector('#plateItemsLayer');
      const removeHints = (order && order.hintRemoveIds) || [];

      if (!plateItems || plateItems.length === 0) {
        layer.innerHTML = `<div class="plate-empty-hint">点下面食材或拖进来</div>`;
        return;
      }

      // Arrange items organically inside the bowl / pavlova / fancy plate
      const positions = [
        { x: 50, y: 52, rot: -6 },
        { x: 34, y: 50, rot: 8 },
        { x: 66, y: 50, rot: -10 },
        { x: 42, y: 38, rot: 5 },
        { x: 58, y: 38, rot: -8 },
        { x: 28, y: 40, rot: 12 },
        { x: 72, y: 40, rot: -12 },
        { x: 50, y: 30, rot: 4 },
        { x: 38, y: 60, rot: -5 },
        { x: 62, y: 60, rot: 9 },
        { x: 50, y: 20, rot: -4 },
        { x: 44, y: 26, rot: 7 },
      ];

      layer.innerHTML = plateItems
        .map((item, idx) => {
          const pos = positions[idx % positions.length];
          const stackLift = vesselType === 'fancy_plate' ? Math.floor(idx / 5) * -8 : 0;
          const isRemoveHint = removeHints.includes(item.ingredientId);
          return `
            <button
              class="plate-item-btn ${item.justAdded ? 'pop-in' : ''} ${isRemoveHint ? 'remove-hint-glow' : ''}"
              data-uid="${item.uid}"
              type="button"
              style="left:${pos.x}%; top:calc(${pos.y}% + ${stackLift}px); --rot:${pos.rot}deg;"
              title="点一下拿出来"
              aria-label="Remove ${item.ingredientId}"
            >
              ${scenes.renderIngredientSvg(item.ingredientId, 'plate-ing')}
            </button>`;
        })
        .join('');

      layer.querySelectorAll('.plate-item-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          cb.onRemovePlateItem && cb.onRemovePlateItem(btn.dataset.uid);
        });
      });
    }

    function renderShelf(scene, plateItems, order, disabled) {
      const shelf = container.querySelector('#ingredientShelf');
      const ingredients = catalog.getSceneIngredients(scene.id);
      const counts = {};
      for (const p of plateItems) {
        counts[p.ingredientId] = (counts[p.ingredientId] || 0) + 1;
      }
      const hintIds = (order && order.hintIngredientIds) || [];

      shelf.innerHTML = ingredients
        .map((ing) => {
          const cnt = counts[ing.id] || 0;
          const isHint = hintIds.includes(ing.id);
          return `
            <button
              class="ing-card ${isHint ? 'hint-glow' : ''} ${disabled ? 'is-disabled' : ''}"
              data-ing="${ing.id}"
              type="button"
              ${disabled ? 'disabled' : ''}
              style="--ing-color: ${ing.hex}"
            >
              ${cnt > 0 ? `<span class="ing-count-badge">${cnt}</span>` : ''}
              <span class="ing-art">${scenes.renderIngredientSvg(ing.id, 'shelf-ing')}</span>
              <span class="ing-name-en">${ing.name}</span>
              <span class="ing-name-zh">${ing.labelZh}</span>
            </button>`;
        })
        .join('');

      shelf.querySelectorAll('.ing-card').forEach((card) => {
        bindCardTapAndDrag(card);
      });
    }

    function bindCardTapAndDrag(card) {
      const ingId = card.dataset.ing;
      const ghost = container.querySelector('#dragGhost');
      const vesselZone = container.querySelector('#vesselZone');

      card.addEventListener('pointerdown', (e) => {
        if (card.disabled) return;
        e.preventDefault();
        card.setPointerCapture(e.pointerId);
        dragState = {
          pointerId: e.pointerId,
          ingId,
          startX: e.clientX,
          startY: e.clientY,
          dragging: false,
        };
      });

      card.addEventListener('pointermove', (e) => {
        if (!dragState || dragState.pointerId !== e.pointerId) return;
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        if (!dragState.dragging && Math.hypot(dx, dy) >= 12) {
          dragState.dragging = true;
          ghost.innerHTML = scenes.renderIngredientSvg(ingId, 'ghost-ing');
          ghost.hidden = false;
        }
        if (dragState.dragging) {
          ghost.style.transform = `translate(${e.clientX - 38}px, ${e.clientY - 38}px)`;
          const rect = vesselZone.getBoundingClientRect();
          const over =
            e.clientX >= rect.left - 35 &&
            e.clientX <= rect.right + 35 &&
            e.clientY >= rect.top - 35 &&
            e.clientY <= rect.bottom + 35;
          vesselZone.classList.toggle('drop-active', over);
        }
      });

      function finishPointer(e, cancelled) {
        if (!dragState || dragState.pointerId !== e.pointerId) return;
        const wasDragging = dragState.dragging;
        const id = dragState.ingId;
        dragState = null;
        ghost.hidden = true;
        vesselZone.classList.remove('drop-active');

        if (cancelled) return;

        if (!wasDragging) {
          // Simple child-friendly tap!
          card.classList.remove('card-bounce');
          void card.offsetWidth;
          card.classList.add('card-bounce');
          cb.onAddIngredient && cb.onAddIngredient(id);
        } else {
          // Dropped on or near the bowl/plate
          const rect = vesselZone.getBoundingClientRect();
          const inZone =
            e.clientX >= rect.left - 50 &&
            e.clientX <= rect.right + 50 &&
            e.clientY >= rect.top - 50 &&
            e.clientY <= rect.bottom + 50;
          if (inZone) {
            cb.onAddIngredient && cb.onAddIngredient(id);
          }
        }
      }

      card.addEventListener('pointerup', (e) => finishPointer(e, false));
      card.addEventListener('pointercancel', (e) => finishPointer(e, true));
    }

    function showCountToast(text, isRemove) {
      const layer = container.querySelector('#countToastLayer');
      if (!layer) return;
      const el = document.createElement('div');
      el.className = isRemove ? 'count-toast remove' : 'count-toast';
      el.textContent = text;
      layer.appendChild(el);
      setTimeout(() => el.remove(), 950);
    }

    function playCelebrationFx(options) {
      const opts = options || {};
      const fxLayer = container.querySelector('#fxLayer');
      const vessel = container.querySelector('#vesselZone');
      const jar = container.querySelector('#coinJarBtn');
      if (!fxLayer) return;

      const stageRect = fxLayer.getBoundingClientRect();

      // 1. Flying Dollarbucks Coins
      const coinCount = Math.min(8, Math.max(1, opts.dollarbucks || 3));
      if (vessel && jar) {
        const vRect = vessel.getBoundingClientRect();
        const jRect = jar.getBoundingClientRect();
        const startX = vRect.left + vRect.width / 2 - stageRect.left;
        const startY = vRect.top + vRect.height / 2 - stageRect.top;
        const endX = jRect.left + jRect.width / 2 - stageRect.left;
        const endY = jRect.top + jRect.height / 2 - stageRect.top;

        for (let i = 0; i < coinCount; i++) {
          const coin = document.createElement('div');
          coin.className = 'flying-coin';
          coin.innerHTML = scenes.renderDollarbuckSvg();
          coin.style.setProperty('--sx', `${startX + (i - coinCount / 2) * 18}px`);
          coin.style.setProperty('--sy', `${startY}px`);
          coin.style.setProperty('--ex', `${endX}px`);
          coin.style.setProperty('--ey', `${endY}px`);
          coin.style.animationDelay = `${i * 85}ms`;
          fxLayer.appendChild(coin);
          setTimeout(() => coin.remove(), 1200 + i * 90);
        }
      }

      // 2. Floating Hearts / Equipped Celebration Magic FX
      const fxTheme = opts.equippedFx || 'fx_classic';
      let pool = ['⭐', '✨'];
      let burstCount = 8;
      if (opts.hearts) {
        pool = ['💗', '💖', '💕'];
        burstCount = 18;
      } else if (fxTheme === 'fx_bubbles') {
        pool = ['🫧', '💙', '💛', '✨'];
        burstCount = 14;
      } else if (fxTheme === 'fx_rainbow') {
        pool = ['🌈', '✨', '⭐', '🌟'];
        burstCount = 14;
      } else if (fxTheme === 'fx_dinosaurs') {
        pool = ['🦖', '🦕', '⭐', '✨'];
        burstCount = 14;
      } else if (fxTheme === 'fx_fireworks') {
        pool = ['🎆', '🎇', '🎉', '✨', '⭐'];
        burstCount = 20;
      }
      for (let i = 0; i < burstCount; i++) {
        const heart = document.createElement('div');
        heart.className = opts.hearts || fxTheme === 'fx_fireworks' ? 'fx-heart big-heart' : 'fx-sparkle';
        heart.textContent = pool[i % pool.length];
        heart.style.left = `${10 + Math.random() * 80}%`;
        heart.style.top = `${24 + Math.random() * 48}%`;
        heart.style.animationDelay = `${Math.random() * 420}ms`;
        fxLayer.appendChild(heart);
        setTimeout(() => heart.remove(), 1800);
      }
    }

    function openShop(profile) {
      const unlockedCount = profile.unlockedIds.length;
      container.querySelector('#shopBalanceText').textContent = `${profile.dollarbucks} Dollarbucks（已收集 ${unlockedCount} / ${catalog.UNLOCKABLES.length}）`;
      const grid = container.querySelector('#shopGrid');

      const sections = [
        { type: 'hat', title: '👒 主厨帽帽（7 款）' },
        { type: 'sticker', title: '✨ 餐厅互动贴纸（8 款，点一下会唱歌跳舞！）' },
        { type: 'fx', title: '🎆 魔法庆祝特效（5 款）' },
      ];

      grid.innerHTML = sections
        .map((sec) => {
          const items = catalog.UNLOCKABLES.filter((u) => u.type === sec.type);
          return `
            <div class="shop-section">
              <h3 class="shop-sec-title">${sec.title}</h3>
              <div class="shop-sec-grid">
                ${items
                  .map((item) => {
                    const unlocked = profile.unlockedIds.includes(item.id);
                    const equipped =
                      item.type === 'hat'
                        ? profile.equippedHat === item.id
                        : item.type === 'fx'
                          ? (profile.equippedFx || 'fx_classic') === item.id
                          : profile.activeStickers.includes(item.id);
                    const affordable = profile.dollarbucks >= item.cost;
                    const preview =
                      item.type === 'hat'
                        ? `<svg viewBox="-36 -46 72 64" class="shop-preview-svg">${scenes.renderHatSvg(item.id)}</svg>`
                        : item.type === 'fx'
                          ? `<div class="shop-preview-sticker">${scenes.renderFxPreviewSvg(item.id)}</div>`
                          : `<div class="shop-preview-sticker">${scenes.renderStickerSvg(item.id)}</div>`;

                    let btnLabel = `${item.cost} $ 解锁`;
                    let btnClass = affordable ? 'action-btn primary' : 'action-btn locked';
                    if (unlocked) {
                      btnLabel = equipped
                        ? item.type === 'sticker'
                          ? '已贴上 ✓'
                          : '使用中 ✓'
                        : item.type === 'hat'
                          ? '戴上它'
                          : item.type === 'fx'
                            ? '启用特效'
                            : '贴到餐厅';
                      btnClass = equipped ? 'action-btn equipped' : 'action-btn secondary';
                    }

                    return `
                      <div class="shop-item ${unlocked ? 'is-unlocked' : ''} ${equipped ? 'is-equipped' : ''}">
                        <div class="shop-preview">${preview}</div>
                        <div class="shop-item-name">${item.nameZh}</div>
                        <div class="shop-item-en">${item.nameEn}</div>
                        <button class="${btnClass}" data-shop-id="${item.id}" type="button">${btnLabel}</button>
                      </div>`;
                  })
                  .join('')}
              </div>
            </div>`;
        })
        .join('');

      grid.querySelectorAll('button[data-shop-id]').forEach((btn) => {
        btn.addEventListener('click', () => cb.onShopAction && cb.onShopAction(btn.dataset.shopId));
      });

      showModal('#shopModal');
    }

    function openParentPanel(profile) {
      const modeSel = container.querySelector('#modeSelector');
      modeSel.innerHTML = ['l1', 'l2', 'free']
        .map((mid) => {
          const m = catalog.getMode(mid);
          const active = profile.mode === mid ? 'active' : '';
          return `
            <button class="mode-card ${active}" data-mode="${mid}" type="button">
              <div class="mode-card-title">${m.labelZh}</div>
              <div class="mode-card-desc">${m.descZh}</div>
            </button>`;
        })
        .join('');
      modeSel.querySelectorAll('.mode-card').forEach((btn) => {
        btn.addEventListener('click', () => cb.onSetMode && cb.onSetMode(btn.dataset.mode));
      });

      container.querySelector('#parentBgmToggle').checked = Boolean(profile.bgmEnabled);
      container.querySelector('#parentVoiceToggle').checked = Boolean(profile.voiceEnabled);
      const unlockAllToggle = container.querySelector('#parentUnlockAllToggle');
      if (unlockAllToggle) {
        unlockAllToggle.checked = Boolean(profile.unlockAllLevels);
      }

      container.querySelector('#reportDate').textContent = profile.daily.date;
      container.querySelector('#todayStatsRow').innerHTML = `
        <div class="stat-box"><span class="stat-val">${profile.daily.ordersCompleted}</span><span class="stat-lbl">今日完成订单</span></div>
        <div class="stat-box"><span class="stat-val">${profile.daily.accurateCounts}</span><span class="stat-lbl">精准点数次数</span></div>
        <div class="stat-box"><span class="stat-val">${profile.daily.wordsHeard.length}</span><span class="stat-lbl">听过英语词数</span></div>
        <div class="stat-box"><span class="stat-val">${profile.dollarbucks}</span><span class="stat-lbl">当前 Dollarbucks</span></div>
      `;

      const wordsEl = container.querySelector('#wordsHeardChips');
      if (profile.daily.wordsHeard.length === 0) {
        wordsEl.innerHTML = `<span class="empty-words">今天还没有记录，快去点单听英语吧！</span>`;
      } else {
        wordsEl.innerHTML = profile.daily.wordsHeard.map((w) => `<span class="word-chip">${w}</span>`).join('');
      }

      setJsonStatus('', false);
      showModal('#parentModal');
    }

    function spawnStickerSparkles(clientX, clientY, stickerId) {
      const fxLayer = container.querySelector('#fxLayer');
      if (!fxLayer) return;
      const stageRect = fxLayer.getBoundingClientRect();
      const x = clientX ? clientX - stageRect.left : stageRect.width * 0.5;
      const y = clientY ? clientY - stageRect.top : stageRect.height * 0.25;
      const icons =
        stickerId === 'sticker_garland'
          ? ['✨', '⭐', '🌟', '💛', '✨', '⭐']
          : stickerId === 'sticker_balloon'
            ? ['🎈', '✨', '⭐', '💫']
            : ['✨', '⭐', '💖', '🌟'];
      icons.forEach((icon, i) => {
        const el = document.createElement('div');
        el.className = 'fx-sparkle';
        el.textContent = icon;
        el.style.left = `${Math.max(16, Math.min(stageRect.width - 36, x + (i - 2) * 26))}px`;
        el.style.top = `${Math.max(16, Math.min(stageRect.height - 36, y + (i % 2 === 0 ? -12 : 12)))}px`;
        el.style.animationDelay = `${i * 55}ms`;
        fxLayer.appendChild(el);
        setTimeout(() => el.remove(), 1400);
      });
    }

    function openPictureBook() {
      const body = container.querySelector('#pictureBookBody');
      if (!body) return;

      const charsHtml = Object.values(catalog.CHARACTERS)
        .map(
          (ch) => `
          <button class="book-item-card book-char-card" data-book-char="${ch.id}" type="button">
            <div class="book-char-thumb">${scenes.renderCharacterSvg(ch.id, { mood: 'happy' })}</div>
            <div class="book-item-en">${ch.name}</div>
            <div class="book-item-zh">${ch.nameZh}</div>
          </button>`
        )
        .join('');

      const scenesHtml = catalog.SCENE_LIST.map((sc) => {
        const ings = catalog.getSceneIngredients(sc.id);
        return `
          <div class="book-section">
            <h3 style="--sec-accent:${sc.accent}">${sc.titleZh} · ${sc.titleEn}</h3>
            <div class="book-grid">
              ${ings
                .map(
                  (ing) => `
                <button class="book-item-card" data-book-ing="${ing.id}" type="button">
                  <div class="book-ing-thumb">${scenes.renderIngredientSvg(ing.id, 'book-ing')}</div>
                  <div class="book-item-en">${ing.name}</div>
                  <div class="book-item-zh">${ing.labelZh}</div>
                </button>`
                )
                .join('')}
            </div>
          </div>`;
      }).join('');

      body.innerHTML = `
        <div class="book-section">
          <h3>Heeler 家族好朋友 · Meet the Heelers</h3>
          <div class="book-grid book-char-grid">${charsHtml}</div>
        </div>
        ${scenesHtml}
      `;

      body.querySelectorAll('[data-book-char]').forEach((btn) => {
        btn.addEventListener('click', () => {
          btn.classList.remove('card-bounce');
          void btn.offsetWidth;
          btn.classList.add('card-bounce');
          cb.onSpeakBookCharacter && cb.onSpeakBookCharacter(btn.dataset.bookChar);
        });
      });

      body.querySelectorAll('[data-book-ing]').forEach((btn) => {
        btn.addEventListener('click', () => {
          btn.classList.remove('card-bounce');
          void btn.offsetWidth;
          btn.classList.add('card-bounce');
          cb.onSpeakBookIngredient && cb.onSpeakBookIngredient(btn.dataset.bookIng);
        });
      });

      showModal('#pictureBookModal');
    }

    function openFortuneCookie(cookie, cracked) {
      const box = container.querySelector('#fortuneContent');
      if (!box || !cookie) return;
      if (!cracked) {
        box.innerHTML = `
          <div class="fortune-title">🥠 外卖幸运饼干来啦！</div>
          <div class="fortune-sub">点一下咔嚓掰开，看看今天的小任务！</div>
          <button class="fortune-crack-btn" id="crackCookieBtn" type="button" aria-label="Crack Fortune Cookie">
            ${scenes.renderFortuneCookieSvg(false)}
            <span class="crack-cta">点一下咔嚓掰开！</span>
          </button>
          <button class="action-btn secondary" id="skipFortuneBtn" type="button">直接下一单</button>
        `;
        box.querySelector('#crackCookieBtn').addEventListener('click', () => {
          cb.onCrackFortuneCookie && cb.onCrackFortuneCookie(cookie);
        });
        box.querySelector('#skipFortuneBtn').addEventListener('click', () => {
          hideModal('#fortuneModal');
          cb.onContinueAfterFortune && cb.onContinueAfterFortune();
        });
      } else {
        box.innerHTML = `
          <div class="fortune-title">✨ 咔嚓！幸运纸条！</div>
          <div class="fortune-art-cracked">${scenes.renderFortuneCookieSvg(true)}</div>
          <div class="fortune-slip">
            <div class="fortune-emoji">${cookie.emoji}</div>
            <div class="fortune-en">${cookie.en}</div>
            <div class="fortune-zh">${cookie.zh}</div>
          </div>
          <div class="fortune-actions">
            <button class="action-btn secondary" id="replayFortuneBtn" type="button">🔊 再听一遍</button>
            <button class="action-btn primary" id="continueFortuneBtn" type="button">完成啦！继续下一单 →</button>
          </div>
        `;
        box.querySelector('#replayFortuneBtn').addEventListener('click', () => {
          cb.onReplayFortuneCookie && cb.onReplayFortuneCookie(cookie);
        });
        box.querySelector('#continueFortuneBtn').addEventListener('click', () => {
          hideModal('#fortuneModal');
          cb.onContinueAfterFortune && cb.onContinueAfterFortune();
        });
      }
      showModal('#fortuneModal');
    }

    function showScorePop(text) {
      const layer = container.querySelector('#scorePopLayer');
      const hud = container.querySelector('#levelProgressHud');
      if (hud) {
        hud.classList.remove('score-pulse');
        void hud.offsetWidth;
        hud.classList.add('score-pulse');
      }
      if (!layer) return;
      const el = document.createElement('div');
      el.className = 'score-pop-toast';
      el.textContent = text;
      layer.appendChild(el);
      setTimeout(() => el.remove(), 1000);
    }

    function openLevelMap(profile) {
      const body = container.querySelector('#levelMapBody');
      if (!body) return;
      const lp = profile.levelProgress || {};
      const passedCount = Object.values(lp).filter((x) => x && x.passed).length;
      const totalStars = Object.values(lp).reduce((s, x) => s + ((x && x.stars) || 0), 0);
      const sub = container.querySelector('#mapSummarySub');
      if (sub) {
        sub.textContent = `已通关 ${passedCount} / 16 关 · 累计 ${totalStars} / 48 ⭐`;
      }

      body.innerHTML = catalog.CHAPTERS.map((ch) => {
        const levels = catalog.getChapterLevels(ch.index);
        return `
          <div class="map-chapter">
            <h3 style="--chap-accent:${ch.accent}">${ch.titleZh}</h3>
            <div class="map-level-grid">
              ${levels
                .map((lv) => {
                  const prog = lp[String(lv.id)] || { unlocked: lv.id === 1, passed: false, bestScore: 0, stars: 0 };
                  const unlocked = Boolean(profile.unlockAllLevels || prog.unlocked || lv.id === 1);
                  const isCurrent = profile.activeLevelId === lv.id;
                  const starsStr = unlocked
                    ? [1, 2, 3].map((n) => `<span class="m-star ${n <= prog.stars ? 'lit' : ''}">★</span>`).join('')
                    : `<span class="m-lock">🔒</span>`;
                  return `
                    <button
                      class="map-level-card ${unlocked ? 'is-unlocked' : 'is-locked'} ${isCurrent ? 'is-current' : ''} ${lv.isChapterBoss ? 'is-boss' : ''}"
                      data-level-id="${lv.id}"
                      type="button"
                      ${unlocked ? '' : 'disabled'}
                      style="--chap-accent:${ch.accent}"
                    >
                      <div class="map-lv-top">
                        <span class="map-lv-num">L${lv.id}</span>
                        ${lv.isChapterBoss ? `<span class="boss-crown">${lv.isFinale ? '🏆' : '👑'}</span>` : ''}
                      </div>
                      <div class="map-lv-title">${lv.titleZh}</div>
                      <div class="map-lv-target">目标 ${lv.targetScore} 分</div>
                      <div class="map-lv-stars">${starsStr}</div>
                    </button>`;
                })
                .join('')}
            </div>
          </div>`;
      }).join('');

      body.querySelectorAll('.map-level-card[data-level-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.levelId);
          hideModal('#levelMapModal');
          cb.onSelectLevel && cb.onSelectLevel(id);
        });
      });

      showModal('#levelMapModal');
    }

    function openLevelClearModal(info) {
      const box = container.querySelector('#levelClearContent');
      if (!box || !info) return;
      const { level, score, stars, bonusDollarbucks, unlockedNextLevelId, isGrandFinale } = info;
      const starsHtml = [1, 2, 3]
        .map((n) => `<span class="clear-star ${n <= stars ? 'lit' : ''}">★</span>`)
        .join('');

      const nextBtnHtml = unlockedNextLevelId
        ? `<button class="action-btn primary clear-big-btn" id="nextLevelBtn" type="button">下一关 L${unlockedNextLevelId} →</button>`
        : '';

      box.innerHTML = `
        <div class="clear-banner">${isGrandFinale ? '🏆🎆 全家 16 关大通关！🎆🏆' : `🎉 第 ${level.id} 关过关啦！`}</div>
        <div class="clear-subtitle">${level.titleZh}</div>
        <div class="clear-stars-row">${starsHtml}</div>
        <div class="clear-metrics">
          <div class="clear-metric"><span>得分</span><strong>${score} / ${level.targetScore}</strong></div>
          <div class="clear-metric"><span>通关奖励</span><strong>+${bonusDollarbucks} $</strong></div>
        </div>
        ${
          isGrandFinale
            ? `<div class="finale-note">Wackadoo! 你已经是布鲁伊魔法餐厅的终极五星大主厨啦！</div>`
            : unlockedNextLevelId
              ? `<div class="unlock-note">✨ 已解锁第 ${unlockedNextLevelId} 关！</div>`
              : ''
        }
        <div class="clear-actions">
          ${nextBtnHtml}
          <button class="action-btn secondary clear-big-btn" id="replayLevelBtn" type="button">再玩一次</button>
          <button class="action-btn secondary clear-big-btn" id="openMapFromClearBtn" type="button">🗺️ 闯关地图</button>
        </div>
      `;

      const nextBtn = box.querySelector('#nextLevelBtn');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          hideModal('#levelClearModal');
          cb.onNextLevel && cb.onNextLevel(unlockedNextLevelId);
        });
      }
      box.querySelector('#replayLevelBtn').addEventListener('click', () => {
        hideModal('#levelClearModal');
        cb.onReplayLevel && cb.onReplayLevel(level.id);
      });
      box.querySelector('#openMapFromClearBtn').addEventListener('click', () => {
        hideModal('#levelClearModal');
        cb.onOpenLevelMap && cb.onOpenLevelMap();
      });

      showModal('#levelClearModal');
    }

    function triggerCustomerEnter() {
      const slot = container.querySelector('#customerSlot');
      if (!slot) return;
      slot.classList.remove('walk-bounce-in', 'walk-bounce-out', 'spicy-blush-shake');
      void slot.offsetWidth;
      slot.classList.add('walk-bounce-in');
      scheduleManagedTimer('customerEnter', () => slot.classList.remove('walk-bounce-in'), 900);
    }

    function triggerCustomerExit() {
      const slot = container.querySelector('#customerSlot');
      if (!slot) return;
      slot.classList.remove('walk-bounce-in', 'walk-bounce-out');
      void slot.offsetWidth;
      slot.classList.add('walk-bounce-out');
      scheduleManagedTimer('customerExit', () => slot.classList.remove('walk-bounce-out'), 520);
    }

    function triggerChefReact() {
      const slot = container.querySelector('#chefSlot');
      if (!slot) return;
      slot.classList.remove('chef-lean-cheer');
      void slot.offsetWidth;
      slot.classList.add('chef-lean-cheer');
      scheduleManagedTimer('chefReact', () => slot.classList.remove('chef-lean-cheer'), 480);
    }

    function triggerPokeAnim(roleKey, animClass) {
      const slot = container.querySelector(roleKey === 'chef' ? '#chefSlot' : '#customerSlot');
      const fxLayer = container.querySelector('#fxLayer');
      if (slot) {
        slot.classList.remove('poke-jump', 'poke-spin', 'poke-wiggle-tongue');
        void slot.offsetWidth;
        slot.classList.add(animClass || 'poke-jump');
        scheduleManagedTimer(
          `poke_${roleKey}`,
          () => slot.classList.remove('poke-jump', 'poke-spin', 'poke-wiggle-tongue'),
          720
        );
      }
      if (slot && fxLayer) {
        const sRect = slot.getBoundingClientRect();
        const fRect = fxLayer.getBoundingClientRect();
        const cx = sRect.left + sRect.width / 2 - fRect.left;
        const cy = sRect.top + sRect.height * 0.25 - fRect.top;
        ['⭐', '🎵', '✨', '💫'].forEach((icon, i) => {
          const el = document.createElement('div');
          el.className = 'fx-sparkle';
          el.textContent = icon;
          el.style.left = `${cx + (i - 1.5) * 26}px`;
          el.style.top = `${cy + (i % 2 === 0 ? -12 : 10)}px`;
          el.style.animationDelay = `${i * 50}ms`;
          fxLayer.appendChild(el);
          setTimeout(() => el.remove(), 1100);
        });
      }
    }

    function playCookStepFx(sceneId, step) {
      const plateLayer = container.querySelector('#plateItemsLayer');
      const fxLayer = container.querySelector('#fxLayer');
      const vessel = container.querySelector('#vesselZone');
      if (plateLayer) {
        const cls = sceneId === 'bbq' ? 'salad-spinning' : sceneId === 'takeaway' ? 'wok-flip-items' : 'plate-joy-bounce';
        plateLayer.classList.remove('salad-spinning', 'wok-flip-items', 'plate-joy-bounce');
        void plateLayer.offsetWidth;
        plateLayer.classList.add(cls);
        scheduleManagedTimer(
          'cookPlateFx',
          () => plateLayer.classList.remove('salad-spinning', 'wok-flip-items', 'plate-joy-bounce'),
          560
        );
      }
      if (fxLayer && vessel) {
        const vRect = vessel.getBoundingClientRect();
        const fRect = fxLayer.getBoundingClientRect();
        const cx = vRect.left + vRect.width / 2 - fRect.left;
        const cy = vRect.top + vRect.height * 0.35 - fRect.top;
        let icons = ['✨', '🌈', '⭐', '💫'];
        if (sceneId === 'pavlova') {
          icons = step >= 3 ? ['🔴', '🟡', '🔵', '🟢', '🟣', '✨'] : ['☁️', '🍦', '✨', '💫'];
        } else if (sceneId === 'fancy') {
          icons = step >= 2 ? ['✨', '🌟', '💛', '💗', '⭐'] : ['💗', '💨', '✨', '💗'];
        } else if (sceneId === 'takeaway') {
          icons = step >= 3 ? ['📦', '✨', '⭐', '🎉'] : ['🔥', '🔥', '✨', '💥'];
        }
        icons.forEach((icon, i) => {
          const el = document.createElement('div');
          el.className = 'fx-sparkle';
          el.textContent = icon;
          el.style.left = `${cx + (i - (icons.length - 1) / 2) * 28}px`;
          el.style.top = `${cy + (i % 2 === 0 ? -16 : 8)}px`;
          el.style.animationDelay = `${i * 45}ms`;
          fxLayer.appendChild(el);
          setTimeout(() => el.remove(), 1100);
        });
      }
    }

    function playChompAnimation(plateItems, options) {
      const opts = options || {};
      const fxLayer = container.querySelector('#fxLayer');
      const vessel = container.querySelector('#vesselZone');
      const customerSlot = container.querySelector('#customerSlot');
      const bites = (plateItems || []).slice(0, 5);

      // Clear any previous in-flight chomp timers cleanly
      for (const id of chompTimers) {
        clearTimeout(id);
      }
      chompTimers.clear();
      if (activeChompResolve) {
        const prev = activeChompResolve;
        activeChompResolve = null;
        prev({ cancelled: true });
      }

      if (!fxLayer || !vessel || !customerSlot || bites.length === 0) {
        return Promise.resolve({ cancelled: false });
      }

      vessel.classList.add('plate-slide-serve');
      const fRect = fxLayer.getBoundingClientRect();
      const vRect = vessel.getBoundingClientRect();
      const cRect = customerSlot.getBoundingClientRect();
      const sx = vRect.left + vRect.width / 2 - fRect.left;
      const sy = vRect.top + vRect.height * 0.45 - fRect.top;
      const ex = cRect.left + cRect.width * 0.48 - fRect.left;
      const ey = cRect.top + cRect.height * 0.42 - fRect.top;

      const scheduleChomp = (fn, ms) => {
        const id = setTimeout(() => {
          chompTimers.delete(id);
          fn();
        }, ms);
        chompTimers.add(id);
        return id;
      };

      return new Promise((resolve) => {
        activeChompResolve = resolve;
        bites.forEach((item, idx) => {
          const delay = idx * 175;
          scheduleChomp(() => {
            const biteEl = document.createElement('div');
            biteEl.className = 'flying-bite';
            biteEl.innerHTML = scenes.renderIngredientSvg(item.ingredientId, 'bite-ing');
            biteEl.style.setProperty('--sx', `${sx + (idx - 2) * 14}px`);
            biteEl.style.setProperty('--sy', `${sy}px`);
            biteEl.style.setProperty('--ex', `${ex}px`);
            biteEl.style.setProperty('--ey', `${ey}px`);
            fxLayer.appendChild(biteEl);

            scheduleChomp(() => {
              biteEl.remove();
              customerSlot.classList.remove('char-chomp-bounce');
              void customerSlot.offsetWidth;
              customerSlot.classList.add('char-chomp-bounce');
              opts.onBite && opts.onBite(idx);
              ['✨', '🍪', '💫'].forEach((c, ci) => {
                const crumb = document.createElement('div');
                crumb.className = 'fx-crumb';
                crumb.textContent = c;
                crumb.style.left = `${ex + (ci - 1) * 20}px`;
                crumb.style.top = `${ey + (ci === 1 ? -14 : 6)}px`;
                fxLayer.appendChild(crumb);
                scheduleChomp(() => crumb.remove(), 650);
              });
            }, 340);
          }, delay);
        });

        // Wait until the last bite lands + its 650ms crumb burst finishes completely
        const totalMs = Math.max(0, (bites.length - 1) * 175) + 340 + 650;
        scheduleChomp(() => {
          vessel.classList.remove('plate-slide-serve');
          customerSlot.classList.remove('char-chomp-bounce');
          if (activeChompResolve === resolve) {
            activeChompResolve = null;
          }
          resolve({ cancelled: false });
        }, totalMs);
      });
    }

    function playSpicyComedyFx() {
      const customerSlot = container.querySelector('#customerSlot');
      const fxLayer = container.querySelector('#fxLayer');
      if (customerSlot) {
        customerSlot.classList.add('spicy-blush-shake');
        scheduleManagedTimer('spicy', () => customerSlot.classList.remove('spicy-blush-shake'), 2200);
      }
      if (customerSlot && fxLayer) {
        const cRect = customerSlot.getBoundingClientRect();
        const fRect = fxLayer.getBoundingClientRect();
        const cx = cRect.left + cRect.width / 2 - fRect.left;
        const cy = cRect.top + 8 - fRect.top;
        ['🔥', '💨', '🌶️', '🔥', '💨', '😂'].forEach((icon, i) => {
          const el = document.createElement('div');
          el.className = 'fx-heart big-heart';
          el.textContent = icon;
          el.style.left = `${cx + (i - 2.5) * 24}px`;
          el.style.top = `${cy + (i % 2) * 14}px`;
          el.style.animationDelay = `${i * 90}ms`;
          fxLayer.appendChild(el);
          setTimeout(() => el.remove(), 1800);
        });
      }
    }

    function playWaterSplashFx() {
      const tapBtn = container.querySelector('#waterTapBtn');
      const fxLayer = container.querySelector('#fxLayer');
      if (tapBtn) {
        tapBtn.classList.remove('tap-jiggle');
        void tapBtn.offsetWidth;
        tapBtn.classList.add('tap-jiggle');
        scheduleManagedTimer('waterTap', () => tapBtn.classList.remove('tap-jiggle'), 500);
      }
      if (tapBtn && fxLayer) {
        const tRect = tapBtn.getBoundingClientRect();
        const fRect = fxLayer.getBoundingClientRect();
        const x = tRect.left + tRect.width * 0.3 - fRect.left;
        const y = tRect.top + tRect.height * 0.7 - fRect.top;
        ['💧', '💦', '💧', '✨', '💦'].forEach((icon, i) => {
          const el = document.createElement('div');
          el.className = 'fx-water-drop';
          el.textContent = icon;
          el.style.left = `${x + (i - 2) * 18}px`;
          el.style.top = `${y}px`;
          el.style.animationDelay = `${i * 60}ms`;
          fxLayer.appendChild(el);
          setTimeout(() => el.remove(), 1000);
        });
      }
    }

    buildShell();

    return {
      render,
      showCountToast,
      showScorePop,
      playCelebrationFx,
      cancelTransientAnimations,
      triggerCustomerEnter,
      triggerCustomerExit,
      triggerChefReact,
      triggerPokeAnim,
      playCookStepFx,
      playChompAnimation,
      playSpicyComedyFx,
      playWaterSplashFx,
      openShop,
      openPictureBook,
      openFortuneCookie,
      openLevelMap,
      openLevelClearModal,
      openParentPanel,
      hideShop: () => hideModal('#shopModal'),
      hidePictureBook: () => hideModal('#pictureBookModal'),
      hideFortune: () => hideModal('#fortuneModal'),
      hideLevelMap: () => hideModal('#levelMapModal'),
      hideLevelClear: () => hideModal('#levelClearModal'),
      hideParent: () => hideModal('#parentModal'),
    };
  }

  const api = {
    createUI,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
