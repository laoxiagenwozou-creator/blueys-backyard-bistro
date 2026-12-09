#!/usr/bin/env node
/**
 * Automated verification suite for Bluey's Backyard Bistro (M1)
 * Runs in pure Node.js with zero npm dependencies.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const GAME_DIR = path.join(ROOT, 'game');

const require = createRequire(import.meta.url);
const Catalog = require(path.join(GAME_DIR, 'catalog.js'));
const Profile = require(path.join(GAME_DIR, 'profile.js'));
const Order = require(path.join(GAME_DIR, 'order.js'));
const AudioMod = require(path.join(GAME_DIR, 'audio.js'));
const Animator = require(path.join(GAME_DIR, 'animator.js'));
const Scenes = require(path.join(GAME_DIR, 'scenes.js'));

const results = [];

async function runTest(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err && err.stack ? err.stack : err}`);
  }
}

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

console.log("Running Bluey's Backyard Bistro M5 Test Suite...\n");

// 1. 4 Scenes & Catalog Integrity (including M3 Takeaway & 3-voice family cast)
await runTest('1. 4 scenes (incl. Takeaway), 3-voice family cast, Fortune Cookies, and complete catalog', () => {
  assert.equal(Catalog.SCENE_LIST.length, 4, 'Must have exactly 4 scenes');
  assert.deepEqual(
    Catalog.SCENE_LIST.map((s) => s.id),
    ['bbq', 'pavlova', 'fancy', 'takeaway']
  );
  assert.equal(Catalog.CHARACTERS.chilli.voiceProfile, 'mum', 'Chilli must use mum voiceProfile');
  assert.equal(Catalog.CHARACTERS.bandit.voiceProfile, 'dad', 'Bandit must use dad voiceProfile');
  const recSrc = fs.readFileSync(path.join(GAME_DIR, 'record_voices.py'), 'utf-8');
  assert.ok(recSrc.includes('MUM_VOICE = "en-AU-NatashaNeural"'), 'record_voices.py must define MUM_VOICE');
  assert.ok(recSrc.includes('DAD_VOICE = "en-AU-WilliamMultilingualNeural"'), 'record_voices.py must define DAD_VOICE');
  assert.ok(recSrc.includes('CHILD_VOICE = "en-US-AnaNeural"'), 'record_voices.py must define CHILD_VOICE');
  assert.ok(recSrc.includes('mum_may_i_have_prefix'), 'record_voices.py must define Chilli ordering prefix');

  const expectedIngredients = {
    bbq: ['red_pepper', 'yellow_pepper', 'green_pepper', 'tomato', 'lettuce'],
    pavlova: ['strawberry', 'banana', 'kiwi', 'blueberry', 'cream', 'edamame'],
    fancy: ['bread', 'cheese', 'tomato', 'lettuce', 'bacon', 'strawberry', 'baked_beans'],
    takeaway: ['spring_roll', 'noodles', 'dumpling', 'rice', 'fortune_cookie'],
  };

  for (const [sceneId, reqIds] of Object.entries(expectedIngredients)) {
    const scene = Catalog.getScene(sceneId);
    assert.ok(scene, `Scene ${sceneId} exists`);
    for (const ingId of reqIds) {
      assert.ok(scene.ingredients.includes(ingId), `${sceneId} includes ${ingId}`);
      const ing = Catalog.getIngredient(ingId);
      assert.ok(ing && ing.name && ing.plural && ing.labelZh && ing.voiceKey && ing.voicePluralKey);
      const svg = Scenes.renderIngredientSvg(ingId);
      assert.ok(svg.includes('<svg') || svg.includes('<img'), `Art exists for ${ingId}`);
    }
  }

  // Fortune Cookie parent-child Easter egg data (8 items + matching record_voices.py clips)
  assert.equal(Catalog.FORTUNE_COOKIES.length, 8, 'Must have 8 Fortune Cookie prompts');
  for (const fc of Catalog.FORTUNE_COOKIES) {
    assert.ok(fc.id && fc.en && fc.zh && fc.emoji && fc.voiceKey);
    assert.ok(recSrc.includes(`"${fc.voiceKey}"`), `record_voices.py includes ${fc.voiceKey}`);
  }
  assert.equal(Catalog.SCENES.takeaway.hasFortuneCookieEgg, true);
  assert.equal(Catalog.SCENES.takeaway.chef, 'bluey');
  assert.ok(Scenes.renderFortuneCookieSvg(false).includes('<svg'));
  assert.ok(Scenes.renderFortuneCookieSvg(true).includes('<svg'));
  assert.ok(Scenes.renderVesselSvg('takeaway_box').includes('<svg') || Scenes.renderVesselSvg('takeaway_box').includes('<img'));

  // All 4 iconic characters and 5 expression states render valid art + Picture Book catchphrases
  for (const charId of ['bluey', 'bingo', 'bandit', 'chilli']) {
    const ch = Catalog.CHARACTERS[charId];
    assert.ok(ch && ch.catchphraseEn, `Character ${charId} has catchphraseEn`);
    for (const mood of ['expectant', 'puzzled', 'happy', 'love', 'silly']) {
      const svg = Scenes.renderCharacterSvg(charId, { mood, withApron: true, hatId: 'hat_french' });
      assert.ok(svg.includes('<svg') || svg.includes('<img'), `${charId}:${mood} renders valid markup`);
    }
  }

  // Fancy scene requires toy phone opening Easter egg
  assert.equal(Catalog.SCENES.fancy.requiresPhoneRing, true);
  assert.ok(Catalog.SCENES.pavlova.easterEgg && Catalog.SCENES.pavlova.easterEgg.ingredient === 'edamame');
});

// 2. L1 & L2 Order Generation Bounds, No Consecutive Duplicates, Chilli Alternating Turns & Takeaway
await runTest('2. L1/L2 order generation bounds across all 4 scenes, Chilli alternating turns, and Edamame egg', () => {
  const rng = makeSeededRng(20261209);

  for (const sceneId of ['bbq', 'pavlova', 'fancy', 'takeaway']) {
    // L1: 1-2 types, total 1-5
    let prevSig = '';
    for (let i = 0; i < 40; i++) {
      const ord = Order.generateOrder(sceneId, 'l1', { previousSignature: prevSig, rng, forceEasterEgg: false });
      assert.ok(ord.items.length >= 1 && ord.items.length <= 2, `L1 ${sceneId} types in [1,2], got ${ord.items.length}`);
      assert.ok(ord.totalCount >= 1 && ord.totalCount <= 5, `L1 ${sceneId} total in [1,5], got ${ord.totalCount}`);
      assert.notEqual(ord.signature, prevSig, `L1 ${sceneId} should not repeat consecutive signature`);
      assert.ok(ord.speech.text.length > 0 && ord.speech.voiceClips.length > 0);
      assert.ok(ord.speech.voiceClips.every((c) => typeof c === 'string' && c.trim().length > 0));
      prevSig = ord.signature;
    }

    // L2: 2-3 types, total 3-8
    prevSig = '';
    for (let i = 0; i < 40; i++) {
      const ord = Order.generateOrder(sceneId, 'l2', { previousSignature: prevSig, rng, forceEasterEgg: false });
      assert.ok(ord.items.length >= 2 && ord.items.length <= 3, `L2 ${sceneId} types in [2,3], got ${ord.items.length}`);
      assert.ok(ord.totalCount >= 3 && ord.totalCount <= 8, `L2 ${sceneId} total in [3,8], got ${ord.totalCount}`);
      assert.notEqual(ord.signature, prevSig, `L2 ${sceneId} should not repeat consecutive signature`);
      prevSig = ord.signature;
    }
  }

  // Fancy Restaurant alternates speaker between Bandit (dad) and Chilli (mum)
  const fancyTurn0 = Order.generateOrder('fancy', 'l1', { fancyTurnIndex: 0, rng });
  const fancyTurn1 = Order.generateOrder('fancy', 'l1', { fancyTurnIndex: 1, rng });
  const fancyTurn2 = Order.generateOrder('fancy', 'l1', { fancyTurnIndex: 2, rng });
  assert.equal(fancyTurn0.speakerId, 'bandit');
  assert.equal(fancyTurn0.voiceProfile, 'dad');
  assert.equal(fancyTurn1.speakerId, 'chilli');
  assert.equal(fancyTurn1.voiceProfile, 'mum');
  assert.equal(fancyTurn1.speech.voiceClips[0], 'mum_may_i_have_prefix');
  assert.equal(fancyTurn2.speakerId, 'bandit');
  assert.equal(fancyTurn2.voiceProfile, 'dad');

  // Pavlova Edamame Easter Egg
  const eggOrder = Order.generateOrder('pavlova', 'l1', { forceEasterEgg: true, rng });
  assert.equal(eggOrder.isEdamameEasterEgg, true);
  assert.equal(eggOrder.customer, 'bluey');
  assert.equal(eggOrder.items[0].ingredientId, 'edamame');
  assert.ok(eggOrder.speech.text.toLowerCase().includes('edamame'));
});

// 3. Serve Evaluation: Exact, Missing, Extra, Never-Clear-Plate, Anti-Frustration on 2nd Wrong Serve
await runTest('3. Serve evaluation: exact match, missing/extra hints, and anti-frustration glow after 2 wrong serves', () => {
  const order = {
    id: 'ord_test_1',
    sceneId: 'bbq',
    modeId: 'l1',
    customer: 'bluey',
    items: [
      { ingredientId: 'red_pepper', count: 2 },
      { ingredientId: 'green_pepper', count: 1 },
    ],
    totalCount: 3,
    signature: 'green_pepper:1|red_pepper:2',
    wrongServeCount: 0,
    hintIngredientIds: [],
    hintRemoveIds: [],
  };

  // Attempt 1: Missing 1 red pepper -> gentle hint, never clears plate, no golden hint yet
  const plateMissing = [{ ingredientId: 'red_pepper' }, { ingredientId: 'green_pepper' }];
  const res1 = Order.evaluateServe(order, plateMissing);
  assert.equal(res1.status, 'missing');
  assert.equal(res1.matched, false);
  assert.equal(res1.clearPlate, false);
  assert.equal(res1.wrongServeCount, 1);
  assert.equal(res1.showFrustrationHint, false);
  assert.equal(res1.hintIngredientIds.length, 0);
  assert.match(res1.messageEn, /Almost! One more red pepper, please!/i);

  // Attempt 2: Still missing -> wrongServeCount === 2 -> triggers anti-frustration golden highlight!
  order.wrongServeCount = res1.wrongServeCount;
  const res2 = Order.evaluateServe(order, plateMissing);
  assert.equal(res2.status, 'missing');
  assert.equal(res2.clearPlate, false);
  assert.equal(res2.wrongServeCount, 2);
  assert.equal(res2.showFrustrationHint, true);
  assert.deepEqual(res2.hintIngredientIds, ['red_pepper']);

  // Extra item check (too many red peppers)
  const plateExtra = [
    { ingredientId: 'red_pepper' },
    { ingredientId: 'red_pepper' },
    { ingredientId: 'red_pepper' },
    { ingredientId: 'green_pepper' },
  ];
  order.wrongServeCount = 1;
  const resExtra = Order.evaluateServe(order, plateExtra);
  assert.equal(resExtra.status, 'extra');
  assert.equal(resExtra.matched, false);
  assert.equal(resExtra.clearPlate, false);
  assert.equal(resExtra.showFrustrationHint, true);
  assert.deepEqual(resExtra.hintRemoveIds, ['red_pepper']);
  assert.match(resExtra.messageEn, /too many red peppers/i);

  // Exact match
  const plateExact = [
    { ingredientId: 'red_pepper' },
    { ingredientId: 'red_pepper' },
    { ingredientId: 'green_pepper' },
  ];
  const resOk = Order.evaluateServe(order, plateExact);
  assert.equal(resOk.status, 'exact');
  assert.equal(resOk.matched, true);
  assert.equal(resOk.clearPlate, true);
  assert.equal(resOk.additionEquation, '2 + 1 = 3');
  // Rebalanced economy: bbq base 1 (wrongServeCount=1 -> no zero-mistake bonus) => 1 Dollarbuck
  assert.ok(resOk.dollarbucks >= 1 && resOk.dollarbucks <= 3);

  // M2 check: voiceClips must NEVER contain empty strings or falsy items even with unknown ingredients
  for (const r of [res1, res2, resExtra, resOk]) {
    assert.ok(Array.isArray(r.voiceClips));
    assert.ok(
      r.voiceClips.every((c) => typeof c === 'string' && c.trim().length > 0),
      `voiceClips must not contain empty strings: ${JSON.stringify(r.voiceClips)}`
    );
  }
  const unknownOrder = {
    ...order,
    items: [{ ingredientId: 'mystery_fruit', count: 1 }],
    wrongServeCount: 0,
  };
  const unknownMissing = Order.evaluateServe(unknownOrder, []);
  const unknownExtra = Order.evaluateServe(order, [{ ingredientId: 'mystery_fruit' }]);
  const unknownSpeech = Order.buildOrderSpeech('bbq', [{ ingredientId: 'mystery_fruit', count: 2 }]);
  for (const clips of [unknownMissing.voiceClips, unknownExtra.voiceClips, unknownSpeech.voiceClips]) {
    assert.ok(clips.every((c) => typeof c === 'string' && c.trim().length > 0));
  }
});

// 4. Free Play Mode Unlimited Mix
await runTest('4. Free play mode allows arbitrary dark-cuisine combos without restriction', () => {
  const freeOrder = Order.generateOrder('fancy', 'free');
  assert.equal(freeOrder.modeId, 'free');
  assert.equal(freeOrder.items.length, 0);

  // Empty plate gently asks to put food first
  const emptyRes = Order.evaluateServe(freeOrder, []);
  assert.equal(emptyRes.status, 'empty_free');
  assert.equal(emptyRes.matched, false);

  // Wild Fancy Restaurant dark cuisine combo succeeds!
  const wildPlate = [
    { ingredientId: 'baked_beans' },
    { ingredientId: 'strawberry' },
    { ingredientId: 'cheese' },
    { ingredientId: 'bacon' },
    { ingredientId: 'lettuce' },
  ];
  const freeRes = Order.evaluateServe(freeOrder, wildPlate, { reactionIndex: 0 });
  assert.equal(freeRes.status, 'free_success');
  assert.equal(freeRes.matched, true);
  assert.equal(freeRes.customerMood, 'silly');
  assert.ok(freeRes.dollarbucks >= 1);
});

// 5. Dollarbucks Settlement & Anti-Double-Click Serve Lock
await runTest('5. Dollarbucks settlement, unlockables purchase, and anti-double-click serve lock', () => {
  const store = Profile.createProfileStore({ now: () => new Date('2026-12-09T10:00:00Z') });
  const lock = Order.createServeLock();

  assert.equal(lock.isLocked(), false);
  assert.equal(lock.acquire(), true);
  assert.equal(lock.isLocked(), true);
  // Rapid second click must be blocked!
  assert.equal(lock.acquire(), false);

  // Award 10 Dollarbucks to unlock French chef hat (rebalanced cost: 10 $)
  const award = store.awardOrderCompletion({
    dollarbucks: 10,
    sceneId: 'fancy',
    words: ['cheese', 'bread', 'thank you'],
  });
  assert.equal(award.totalDollarbucks, 10);
  assert.equal(award.ordersCompletedToday, 1);

  // Release after celebration
  lock.release();
  assert.equal(lock.isLocked(), false);

  // Unlock French chef hat costing 10 Dollarbucks
  const unlockOk = store.unlockItem('hat_french');
  assert.equal(unlockOk.ok, true);
  assert.equal(store.getState().dollarbucks, 0);
  assert.equal(store.getState().equippedHat, 'hat_french');

  // Cannot unlock expensive crown (24 $) when broke
  const unlockFail = store.unlockItem('hat_crown');
  assert.equal(unlockFail.ok, false);
  assert.equal(unlockFail.reason, 'insufficient_dollarbucks');

  // Shop catalog expanded to 20 items across hats (7), stickers (8), and celebration FX (5)
  assert.equal(Catalog.UNLOCKABLES.length, 20, 'Shop must have 20 unlockable items');
  assert.equal(Catalog.UNLOCKABLES.filter((u) => u.type === 'hat').length, 7);
  assert.equal(Catalog.UNLOCKABLES.filter((u) => u.type === 'sticker').length, 8);
  assert.equal(Catalog.UNLOCKABLES.filter((u) => u.type === 'fx').length, 5);

  // Unlock & equip a new Celebration FX item and resetAll() wipes everything back to fresh L1 & 0 $
  store.awardOrderCompletion({ dollarbucks: 20, sceneId: 'bbq' });
  assert.equal(store.unlockItem('fx_bubbles').ok, true);
  assert.equal(store.getState().equippedFx, 'fx_bubbles');
  const wiped = store.resetAll();
  assert.equal(wiped.dollarbucks, 0);
  assert.equal(wiped.activeLevelId, 1);
  assert.equal(wiped.equippedHat, 'hat_classic');
  assert.equal(wiped.equippedFx, 'fx_classic');
  assert.equal(wiped.levelProgress['2'].unlocked, false);
});

// 6. Profile Persistence (`bluey-bistro-v1`), Export/Import Validation & Failure Rollback
await runTest('6. profile.js bluey-bistro-v1 storage, JSON export/import validation, and rollback on failure', () => {
  assert.equal(Profile.STORAGE_KEY, 'bluey-bistro-v1');
  const map = new Map();
  const fakeStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };

  const store = Profile.createProfileStore({
    storage: fakeStorage,
    now: () => new Date('2026-12-09T12:00:00Z'),
  });
  store.setMode('l2');
  store.setActiveScene('pavlova');
  store.recordAccurateCount(7);
  store.awardOrderCompletion({ dollarbucks: 15, sceneId: 'pavlova', words: ['strawberry', 'bonjour'] });

  assert.ok(map.has('bluey-bistro-v1'), 'Saved under bluey-bistro-v1 key');
  const exported = store.exportJSON();

  // Invalid JSON syntax must fail AND preserve existing state
  const badSyntax = store.importJSON('{ broken json');
  assert.equal(badSyntax.ok, false);
  assert.equal(store.getState().dollarbucks, 15);
  assert.equal(store.getState().mode, 'l2');

  // Schema violation (negative dollarbucks / invalid mode) must fail AND roll back
  const badSchema = store.importJSON(
    JSON.stringify({
      version: 1,
      mode: 'hacked_mode',
      activeScene: 'bbq',
      dollarbucks: -99,
      totalOrdersCompleted: 0,
      unlockedIds: ['hat_classic'],
      equippedHat: 'hat_classic',
      activeStickers: [],
      daily: { date: '2026-12-09', ordersCompleted: 0, accurateCounts: 0, wordsHeard: [] },
    })
  );
  assert.equal(badSchema.ok, false);
  assert.equal(store.getState().dollarbucks, 15);
  assert.equal(store.getState().activeScene, 'pavlova');

  // Valid import into a fresh store restores exact progress
  const store2 = Profile.createProfileStore({
    storage: {
      data: new Map(),
      getItem(k) {
        return this.data.has(k) ? this.data.get(k) : null;
      },
      setItem(k, v) {
        this.data.set(k, String(v));
      },
    },
    now: () => new Date('2026-12-09T12:00:00Z'),
  });
  const imported = store2.importJSON(exported);
  assert.equal(imported.ok, true);
  assert.equal(store2.getState().dollarbucks, 15);
  assert.equal(store2.getState().daily.accurateCounts, 7);
  assert.ok(store2.getState().daily.wordsHeard.includes('bonjour'));

  // Takeaway scene is accepted as valid activeScene in profile store & validation
  assert.equal(store2.setActiveScene('takeaway'), true);
  assert.equal(store2.getState().activeScene, 'takeaway');
});

// 7. Audio Engine: BGM Ducking, voiceToken Cancellation, SOUND_DATA Sequential Playback & speechSynthesis Safety Timeout
await runTest('7. audio.js BGM ducking, voiceToken anti-overlap, SOUND_DATA sequence, and speechSynthesis fallback/timeout', async () => {
  // 7a. Fallback to speechSynthesis + BGM ducking + safety timeout when onend never fires
  let spokenUtterances = [];
  let cancelCount = 0;
  const fakeSpeech = {
    getVoices: () => [{ name: 'Ana', lang: 'en-US' }],
    cancel: () => {
      cancelCount += 1;
    },
    speak: (utt) => {
      spokenUtterances.push(utt);
      // Intentionally do NOT call utt.onend to verify safetyTimeoutMs restores BGM!
    },
  };
  class FakeUtterance {
    constructor(text) {
      this.text = text;
    }
  }

  const audio = AudioMod.createAudioEngine({
    soundData: {},
    speechSynthesis: fakeSpeech,
    UtteranceCtor: FakeUtterance,
  });

  const speakPromise = audio.speak({
    text: 'Two red peppers, please!',
    clips: ['num_2', 'ing_red_peppers'],
    safetyTimeoutMs: 45,
  });

  // Immediately ducked while speaking
  assert.equal(audio.getDebugState().isDucked, true);
  assert.equal(spokenUtterances.length, 1);
  assert.equal(spokenUtterances[0].text, 'Two red peppers, please!');

  const res = await speakPromise;
  assert.equal(res.source, 'speechSynthesis');
  assert.equal(res.reason, 'safety_timeout');
  assert.equal(audio.getDebugState().isDucked, false, 'BGM must unduck after safety timeout');
  assert.ok(cancelCount >= 1);

  // 7b. voiceToken cancellation when a second speak interrupts the first
  const p1 = audio.speak({ text: 'First line', safetyTimeoutMs: 250 });
  const tok1 = audio.getDebugState().voiceToken;
  const p2 = audio.speak({ text: 'Second line', safetyTimeoutMs: 35 });
  const tok2 = audio.getDebugState().voiceToken;
  assert.ok(tok2 > tok1, 'voiceToken increments on new utterance');
  const r2 = await p2;
  assert.equal(r2.cancelled, false);
  assert.equal(audio.getDebugState().isDucked, false);
  const r1 = await p1;
  assert.equal(r1.cancelled, true, 'Interrupted utterance resolves cleanly with cancelled=true');

  // 7b-2 (M2): External stopVoice() during active speech MUST restore BGM volume via unduckBgm()
  const pExt = audio.speak({ text: 'External interrupt test', safetyTimeoutMs: 5000 });
  assert.equal(audio.getDebugState().isDucked, true, 'BGM should be ducked while speaking');
  audio.stopVoice();
  assert.equal(audio.getDebugState().isDucked, false, 'stopVoice() must immediately unduck BGM');
  assert.ok(audio.getDebugState().bgmGainLevel > 0.1, 'BGM gain must be restored to normal level');
  const rExt = await pExt;
  assert.equal(rExt.cancelled, true);

  audio.destroy();

  // 7c. SOUND_DATA sequential multi-clip playback with mock AudioContext
  const playedBuffers = [];
  const fakeCtx = {
    state: 'running',
    currentTime: 0,
    destination: {},
    createGain: () => ({ gain: { value: 1, setTargetAtTime: () => {} }, connect: () => {} }),
    decodeAudioData: (ab, onOk) => {
      const buf = { duration: 0.02, byteLength: ab.byteLength };
      onOk(buf);
      return Promise.resolve(buf);
    },
    createBufferSource: () => ({
      buffer: null,
      connect: () => {},
      start() {
        playedBuffers.push(this.buffer);
        setTimeout(() => this.onended && this.onended(), 10);
      },
      stop() {},
    }),
  };

  const audioClips = AudioMod.createAudioEngine({
    soundData: {
      num_2: 'data:audio/mpeg;base64,SUQz',
      ing_red_peppers: 'data:audio/mpeg;base64,SUQz',
    },
    audioContextFactory: () => fakeCtx,
    speechSynthesis: fakeSpeech,
    UtteranceCtor: FakeUtterance,
  });

  const clipRes = await audioClips.speak({
    text: 'Two red peppers',
    clips: ['num_2', 'ing_red_peppers'],
  });
  assert.equal(clipRes.source, 'sound_data');
  assert.equal(clipRes.playedCount, 2);
  assert.equal(playedBuffers.length, 2);
  assert.equal(audioClips.getDebugState().isDucked, false);

  // M3 interactive SFX smoke checks (cookie crack & clickable stickers)
  assert.doesNotThrow(() => {
    audioClips.playCrack();
    audioClips.playStickerSfx('sticker_balloon');
    audioClips.playStickerSfx('sticker_flamingo');
    audioClips.playStickerSfx('sticker_gnome');
    audioClips.playStickerSfx('sticker_garland');
  });
  audioClips.destroy();
});

// 8. pack.py Single-File Bundling Integrity, ART_DATA, `</script` & `</style` Escape Protection
await runTest('8. pack.py builds complete offline HTML with ART_DATA, </script & </style escape, and < 6MB size', () => {
  execFileSync('python3', [path.join(GAME_DIR, 'pack.py')], { stdio: 'pipe' });
  const packedPath = path.join(GAME_DIR, 'preview', 'index.html');
  assert.ok(fs.existsSync(packedPath), 'game/preview/index.html must exist');

  const html = fs.readFileSync(packedPath, 'utf-8');
  const sizeBytes = Buffer.byteLength(html, 'utf-8');
  assert.ok(sizeBytes > 20000, 'Packed HTML should contain full CSS, SVG scenes, and JS modules');
  assert.ok(sizeBytes < 6 * 1024 * 1024, `Packed HTML must stay under 6MB (got ${(sizeBytes / 1048576).toFixed(2)}MB)`);
  assert.ok(!html.includes('href="style.css"'), 'No external stylesheet link left');
  assert.ok(!html.includes('src="catalog.js"'), 'No external script tags left');
  assert.ok(!html.includes('<!-- PACK:'), 'All PACK markers must be replaced');
  assert.ok(html.includes('window.SOUND_DATA ='), 'Contains inline SOUND_DATA block');
  assert.ok(html.includes('window.ART_DATA ='), 'Contains inline ART_DATA block');
  assert.ok(html.includes('BlueyAnimator'), 'Contains inline animator.js module');
  assert.ok(html.includes('bluey-bistro-v1'), 'Contains profile storage key');

  // Verify every inline <script> block parses cleanly as valid JavaScript (and no unescaped </script broke it)
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.ok(scriptMatches.length >= 3, 'Expected SOUND_DATA + ART_DATA + bundled JS script tags');
  const sandbox = { window: {} };
  for (let i = 0; i < scriptMatches.length; i++) {
    const code = scriptMatches[i][1];
    assert.doesNotThrow(() => {
      new vm.Script(code, { filename: `packed-script-${i}.js` });
    }, `Inline script #${i} must have valid JS syntax`);
    if (code.includes('window.ART_DATA =')) {
      vm.runInNewContext(code, sandbox);
    }
  }

  // Verify ART_DATA packed real assets from game/art/
  const artKeys = Object.keys(sandbox.window.ART_DATA || {});
  assert.ok(artKeys.includes('bg_bbq'), 'ART_DATA includes bg_bbq');
  assert.ok(artKeys.includes('bg_pavlova'), 'ART_DATA includes bg_pavlova');
  assert.ok(artKeys.includes('bg_fancy'), 'ART_DATA includes bg_fancy');
  assert.ok(artKeys.includes('char_bluey_happy'), 'ART_DATA includes char_bluey_happy');

  // Test pack.py escape_inline_script & escape_inline_style helpers directly
  const escapedJs = execFileSync(
    'python3',
    ['-c', 'import sys; sys.path.insert(0, "game"); import pack; print(pack.escape_inline_script("a</SCRIPT>b</script>c"))'],
    { cwd: ROOT, encoding: 'utf-8' }
  ).trim();
  assert.equal(escapedJs, 'a<\\/script>b<\\/script>c');

  const escapedCss = execFileSync(
    'python3',
    ['-c', 'import sys; sys.path.insert(0, "game"); import pack; print(pack.escape_inline_style("x</STYLE>y</style>z"))'],
    { cwd: ROOT, encoding: 'utf-8' }
  ).trim();
  assert.equal(escapedCss, 'x<\\/style>y<\\/style>z');
});

// 9. scenes.js Hybrid ART_DATA <img> Rendering + Unique SVG <defs> IDs on Fallback
await runTest('9. scenes.js renders <img> when ART_DATA hits and safely falls back to unique-ID <svg> when absent', () => {
  const prevArt = globalThis.ART_DATA;
  try {
    // 9a. Empty ART_DATA -> falls back to SVG with unique <defs> IDs across repeated renders
    globalThis.ART_DATA = {};
    const bbq1 = Scenes.renderSceneBackgroundSvg('bbq', []);
    const bbq2 = Scenes.renderSceneBackgroundSvg('bbq', []);
    assert.ok(bbq1.includes('<svg') && bbq2.includes('<svg'));
    const id1 = bbq1.match(/id="(qldSky_\d+)"/);
    const id2 = bbq2.match(/id="(qldSky_\d+)"/);
    assert.ok(id1 && id2, 'BBQ fallback SVG must have unique prefixed gradient ID');
    assert.notEqual(id1[1], id2[1], 'Two consecutive renders must never share the same <defs> gradient ID');

    const pav1 = Scenes.renderSceneBackgroundSvg('pavlova', []);
    const pav2 = Scenes.renderSceneBackgroundSvg('pavlova', []);
    assert.notEqual(pav1.match(/id="(pavWall_\d+)"/)[1], pav2.match(/id="(pavWall_\d+)"/)[1]);

    const fancy1 = Scenes.renderSceneBackgroundSvg('fancy', []);
    const fancy2 = Scenes.renderSceneBackgroundSvg('fancy', []);
    assert.notEqual(fancy1.match(/id="(checkerCloth_\d+)"/)[1], fancy2.match(/id="(checkerCloth_\d+)"/)[1]);

    // 9b. Populated ART_DATA -> renders <img class="bistro-art ...">, hat_french overlay, & silly->happy fallback
    globalThis.ART_DATA = {
      bg_bbq: 'data:image/webp;base64,AAAA',
      char_bluey_happy: 'data:image/webp;base64,BBBB',
      char_bingo_happy: 'data:image/webp;base64,BINGO',
      ing_strawberry: 'data:image/webp;base64,CCCC',
      prop_bowl: 'data:image/webp;base64,DDDD',
      prop_phone: 'data:image/webp;base64,EEEE',
      prop_bell: 'data:image/webp;base64,FFFF',
      prop_dollarbuck: 'data:image/webp;base64,GGGG',
      prop_takeaway_box: 'data:image/webp;base64,HHHH',
    };

    const bgWithSticker = Scenes.renderSceneBackgroundSvg('bbq', ['sticker_balloon']);
    assert.ok(bgWithSticker.includes('<img class="bistro-art'));
    assert.ok(bgWithSticker.includes('class="interactive-sticker') && bgWithSticker.includes('data-sticker="sticker_balloon"'));

    const charSilly = Scenes.renderCharacterSvg('bluey', { mood: 'silly' });
    assert.ok(charSilly.includes('<img class="bistro-art') && charSilly.includes('data:image/webp;base64,BBBB'));

    // M3 check: hat_french overlays on Nano Banana 3 PNG portrait
    const bingoFrenchHat = Scenes.renderCharacterSvg('bingo', { mood: 'happy', hatId: 'hat_french' });
    assert.ok(bingoFrenchHat.includes('bistro-hat-overlay'), 'hat_french must render overlay on bitmap portrait');

    assert.ok(Scenes.renderIngredientSvg('strawberry').includes('<img class="bistro-art'));
    assert.ok(Scenes.renderVesselSvg('bowl').includes('<img class="bistro-art'));
    assert.ok(Scenes.renderVesselSvg('takeaway_box').includes('<img class="bistro-art'));
    assert.ok(Scenes.renderToyPhoneSvg().includes('<img class="bistro-art'));
    assert.ok(Scenes.renderServeBellSvg().includes('<img class="bistro-art'));
    assert.ok(Scenes.renderDollarbuckSvg().includes('<img class="bistro-art'));
    // Unpopulated ingredient falls back cleanly to SVG
    assert.ok(Scenes.renderIngredientSvg('tomato').includes('<svg'));

    // Takeaway fallback SVG has unique gradient IDs too
    const take1 = Scenes.renderSceneBackgroundSvg('takeaway', []);
    const take2 = Scenes.renderSceneBackgroundSvg('takeaway', []);
    assert.notEqual(take1.match(/id="(takeWall_\d+)"/)[1], take2.match(/id="(takeWall_\d+)"/)[1]);
  } finally {
    globalThis.ART_DATA = prevArt;
  }
});

// 10. All game/art/*.png filenames strictly match valid catalog keys
await runTest('10. All game/art/*.png filenames match valid catalog/scene/prop keys', () => {
  const artDir = path.join(GAME_DIR, 'art');
  const files = fs.readdirSync(artDir).filter((f) => /\.(png|webp)$/i.test(f));
  assert.ok(files.length > 0, 'game/art/ must contain art assets');

  const validScenes = new Set(Object.keys(Catalog.SCENES));
  const validChars = new Set(Object.keys(Catalog.CHARACTERS));
  const validMoods = new Set(['happy', 'expectant', 'puzzled', 'love', 'silly', 'cooking', 'cheering']);
  const validIngs = new Set(Object.keys(Catalog.INGREDIENTS));
  const validProps = new Set([
    'phone',
    'bell',
    'dollarbuck',
    'bowl',
    'pavlova',
    'fancy_plate',
    'takeaway_box',
    'spoon',
    'piping_bag',
    'cloche',
    'wok',
  ]);

  for (const file of files) {
    const stem = file.replace(/\.(png|webp)$/i, '');
    if (stem.startsWith('bg_')) {
      const scId = stem.slice(3);
      assert.ok(validScenes.has(scId), `Art file ${file} has unknown scene key: ${scId}`);
    } else if (stem.startsWith('char_')) {
      const parts = stem.split('_');
      assert.equal(parts.length, 3, `Art file ${file} must follow char_<id>_<mood>`);
      assert.ok(validChars.has(parts[1]), `Art file ${file} has unknown character: ${parts[1]}`);
      assert.ok(validMoods.has(parts[2]), `Art file ${file} has unknown mood: ${parts[2]}`);
    } else if (stem.startsWith('ing_')) {
      const ingId = stem.slice(4);
      assert.ok(validIngs.has(ingId), `Art file ${file} has unknown ingredient key: ${ingId}`);
    } else if (stem.startsWith('prop_')) {
      const propId = stem.slice(5);
      assert.ok(validProps.has(propId), `Art file ${file} has unknown prop key: ${propId}`);
    } else {
      assert.fail(`Art file ${file} does not match bg_/char_/ing_/prop_ naming convention`);
    }
  }
});

// 11. M4: 4-Scene Hands-On Cooking Step State Machines (progression + one-tap skip never deadlocks)
await runTest('11. animator.js 4-scene cooking mini-mechanics state flow and deadlock-free skip', () => {
  const expected = {
    bbq: { id: 'toss_salad', steps: 3, prop: 'prop_spoon' },
    pavlova: { id: 'pipe_cream', steps: 3, prop: 'prop_piping_bag' },
    fancy: { id: 'cloche_reveal', steps: 2, prop: 'prop_cloche' },
    takeaway: { id: 'wok_toss', steps: 3, prop: 'prop_wok' },
  };

  for (const [sceneId, exp] of Object.entries(expected)) {
    const machine = Animator.createCookStepMachine(sceneId);
    let st = machine.start({ matched: true, dollarbucks: 4 });
    assert.equal(st.active, true);
    assert.equal(st.completed, false);
    assert.equal(st.mechanicId, exp.id);
    assert.equal(st.propKey, exp.prop);
    assert.equal(st.stepsRequired, exp.steps);

    for (let i = 1; i <= exp.steps; i++) {
      st = machine.advance();
      assert.equal(st.step, i);
    }
    assert.equal(st.completed, true);
    assert.equal(st.active, false);

    // Extra advance after completion is safe no-op
    const stExtra = machine.advance();
    assert.equal(stExtra.completed, true);

    // One-tap skip completes immediately without deadlock
    const mSkip = Animator.createCookStepMachine(sceneId);
    mSkip.start({ matched: true });
    const skipped = mSkip.skip();
    assert.equal(skipped.completed, true);
    assert.equal(skipped.active, false);
    assert.equal(skipped.step, exp.steps);
  }
});

// 12. M4: Character Poke Controller Debounce & Role Independence
await runTest('12. animator.js character poke interaction debounce and voice catchphrases', () => {
  let fakeNow = 1000;
  const poke = Animator.createPokeController({ now: () => fakeNow, cooldownMs: 650, rng: () => 0.1 });

  const p1 = poke.poke('chef', 'bingo');
  assert.equal(p1.accepted, true);
  assert.ok(Animator.POKE_ANIMS.includes(p1.animClass));
  assert.ok(p1.line && p1.line.text && p1.line.clips.length > 0);

  // Immediate rapid tap within cooldown must be debounced
  fakeNow += 200;
  const pBlocked = poke.poke('chef', 'bingo');
  assert.equal(pBlocked.accepted, false);
  assert.ok(pBlocked.remainingMs >= 400);

  // Independent role (customer) can still be poked immediately!
  const pCust = poke.poke('customer', 'bandit');
  assert.equal(pCust.accepted, true);
  assert.equal(pCust.line.voiceProfile, 'dad');

  // After cooldown elapses, chef poke succeeds again
  fakeNow += 500;
  const pAfter = poke.poke('chef', 'bingo');
  assert.equal(pAfter.accepted, true);
});

// 13. M4: Wild Dark-Cuisine Spicy Comedy Trigger Conditions
await runTest('13. animator.js dark-cuisine spicy comedy triggers only on wild free-play mixes', () => {
  const fiveDistinct = [
    { ingredientId: 'baked_beans' },
    { ingredientId: 'strawberry' },
    { ingredientId: 'cheese' },
    { ingredientId: 'bacon' },
    { ingredientId: 'lettuce' },
  ];
  const smallPlate = [{ ingredientId: 'tomato' }, { ingredientId: 'bread' }];

  assert.equal(Animator.isWildDarkCuisine('free', fiveDistinct), true);
  assert.equal(Animator.isWildDarkCuisine('free', smallPlate), false);
  assert.equal(Animator.isWildDarkCuisine('l1', fiveDistinct), false);
  assert.equal(Animator.isWildDarkCuisine('l2', fiveDistinct), false);

  const reaction = Animator.buildDarkCuisineReaction();
  assert.equal(reaction.isSpicyComedy, true);
  assert.equal(reaction.customerMood, 'silly');
  assert.ok(reaction.voiceClips.every((c) => typeof c === 'string' && c.trim().length > 0));
});

// 14. M4: Cooking Props & New Poses ART_DATA Mapping + Fallback + M4 Audio SFX Smoke
await runTest('14. scenes.js M4 cooking props/poses ART_DATA mapping + SVG fallback & M4 SFX smoke', () => {
  const prevArt = globalThis.ART_DATA;
  try {
    globalThis.ART_DATA = {};
    for (const propKey of ['prop_spoon', 'prop_piping_bag', 'prop_cloche', 'prop_wok']) {
      const svg = Scenes.renderCookingPropSvg(propKey, 0);
      assert.ok(svg.includes('<svg'), `Fallback SVG renders for ${propKey}`);
    }
    assert.ok(Scenes.renderCookingPropSvg('prop_piping_bag', 2).includes('prop_sprinkles'));
    assert.ok(Scenes.renderWaterTapSvg().includes('<svg'));

    globalThis.ART_DATA = {
      prop_spoon: 'data:image/webp;base64,SPN',
      prop_piping_bag: 'data:image/webp;base64,PIP',
      prop_cloche: 'data:image/webp;base64,CLC',
      prop_wok: 'data:image/webp;base64,WOK',
      char_bingo_cooking: 'data:image/webp;base64,BCK',
      char_bluey_cheering: 'data:image/webp;base64,BCH',
      char_bandit_happy: 'data:image/webp;base64,BHP',
    };
    assert.ok(Scenes.renderCookingPropSvg('prop_spoon', 0).includes('<img class="bistro-art'));
    assert.ok(Scenes.renderCookingPropSvg('prop_cloche', 1).includes('<img class="bistro-art'));
    assert.ok(Scenes.renderCharacterSvg('bingo', { mood: 'cooking' }).includes('data:image/webp;base64,BCK'));
    assert.ok(Scenes.renderCharacterSvg('bluey', { mood: 'cheering' }).includes('data:image/webp;base64,BCH'));
    // Unpopulated cooking pose falls back cleanly to happy bitmap
    assert.ok(Scenes.renderCharacterSvg('bandit', { mood: 'cooking' }).includes('data:image/webp;base64,BHP'));

    // M4 Audio SFX methods smoke check
    const audio = AudioMod.createAudioEngine({});
    assert.doesNotThrow(() => {
      audio.playChomp(0);
      audio.playPokeBoing();
      audio.playSaladToss();
      audio.playCreamPipe();
      audio.playSprinkles();
      audio.playSizzle();
      audio.playWokFlame();
      audio.playBoxFold();
      audio.playWaterSplash();
      audio.playSpicySteam();
    });
    audio.destroy();
  } finally {
    globalThis.ART_DATA = prevArt;
  }
});

// 15. M5: 16-Level Progressive Adventure Catalog & Level-Aware Order Generation
await runTest('15. catalog.js 16-level configuration integrity and level-profile order bounds', () => {
  assert.equal(Catalog.CHAPTERS.length, 4, 'Must have 4 chapters');
  assert.equal(Catalog.LEVELS.length, 16, 'Must have exactly 16 levels');

  const validScenes = new Set(Object.keys(Catalog.SCENES));
  const rng = makeSeededRng(20261209);

  Catalog.LEVELS.forEach((lv, idx) => {
    assert.equal(lv.id, idx + 1, `Level index ${idx} must have id ${idx + 1}`);
    assert.equal(lv.chapterIndex, Math.floor(idx / 4) + 1);
    assert.ok(validScenes.has(lv.sceneId), `L${lv.id} valid sceneId: ${lv.sceneId}`);
    assert.ok(lv.title && lv.titleZh, `L${lv.id} has titles`);
    assert.ok(lv.targetScore > 0, `L${lv.id} targetScore > 0`);
    assert.ok(lv.bonusReward > 0, `L${lv.id} bonusReward > 0`);
    assert.ok(
      lv.orderProfile &&
        lv.orderProfile.minTypes >= 1 &&
        lv.orderProfile.maxTypes >= lv.orderProfile.minTypes &&
        lv.orderProfile.minTotal >= lv.orderProfile.minTypes &&
        lv.orderProfile.maxTotal >= lv.orderProfile.minTotal,
      `L${lv.id} valid orderProfile`
    );

    // Every level generates valid orders within its orderProfile
    const ord = Order.generateOrder(lv.sceneId, 'l1', {
      orderProfile: lv.orderProfile,
      forceEasterEgg: false,
      rng,
    });
    assert.ok(ord.items.length >= lv.orderProfile.minTypes && ord.items.length <= lv.orderProfile.maxTypes);
    assert.ok(ord.totalCount >= lv.orderProfile.minTotal && ord.totalCount <= lv.orderProfile.maxTotal);
  });

  // Chapter bosses on L4, L8, L12, L16 and L16 Grand Finale
  for (const bossId of [4, 8, 12, 16]) {
    assert.equal(Catalog.getLevel(bossId).isChapterBoss, true, `L${bossId} is Chapter Boss`);
  }
  assert.equal(Catalog.getLevel(16).isFinale, true, 'L16 is Grand Finale');
});

// 16. M5: Order Scoring Formula, Star Ratings & Automatic Next-Level Unlock
await runTest('16. order.js scoring rules, star ratings, level completion, and next-level unlock', () => {
  // Base 10 + Accuracy 5 + Cook 5 = 20
  const perfect = Order.calculateOrderScore({ wrongServeCount: 0, cooked: true, modeId: 'l1' });
  assert.equal(perfect.base, 10);
  assert.equal(perfect.accuracyBonus, 5);
  assert.equal(perfect.cookBonus, 5);
  assert.equal(perfect.total, 20);

  // With 1 mistake + cooked = 15
  const withMistake = Order.calculateOrderScore({ wrongServeCount: 1, cooked: true, modeId: 'l1' });
  assert.equal(withMistake.total, 15);

  // Zero mistakes + skipped cook = 15
  const skippedCook = Order.calculateOrderScore({ wrongServeCount: 0, cooked: false, modeId: 'l1' });
  assert.equal(skippedCook.total, 15);

  // Free play always gets accuracy bonus
  const freeScore = Order.calculateOrderScore({ wrongServeCount: 2, cooked: true, modeId: 'free' });
  assert.equal(freeScore.total, 20);

  // Star rating thresholds
  assert.equal(Order.calculateLevelStars(0, 'l1'), 3);
  assert.equal(Order.calculateLevelStars(1, 'l1'), 3);
  assert.equal(Order.calculateLevelStars(2, 'l1'), 2);
  assert.equal(Order.calculateLevelStars(3, 'l1'), 2);
  assert.equal(Order.calculateLevelStars(4, 'l1'), 1);
  assert.equal(Order.calculateLevelStars(9, 'free'), 3);

  // Level completion unlocks L2 and awards bonus Dollarbucks
  const store = Profile.createProfileStore({ now: () => new Date('2026-12-09T14:00:00Z') });
  assert.equal(store.isLevelUnlocked(1), true);
  assert.equal(store.isLevelUnlocked(2), false);

  const clr = store.recordLevelCompletion(1, { score: 40, stars: 3, bonusDollarbucks: 2 });
  assert.equal(clr.ok, true);
  assert.equal(clr.firstPass, true);
  assert.equal(clr.bonusDollarbucks, 2);
  assert.equal(clr.unlockedNextLevelId, 2);
  assert.equal(clr.isGrandFinale, false);
  assert.equal(store.isLevelUnlocked(2), true);
  assert.equal(store.getState().levelProgress['1'].passed, true);
  assert.equal(store.getState().levelProgress['1'].stars, 3);
  assert.equal(store.getState().levelProgress['1'].bestScore, 40);
  assert.equal(store.getState().dollarbucks, 2);

  // Replaying an already-passed level caps replay bonus at 1 Dollarbuck (anti-farming)
  const replay = store.recordLevelCompletion(1, { score: 45, stars: 3, bonusDollarbucks: 2 });
  assert.equal(replay.firstPass, false);
  assert.equal(replay.bonusDollarbucks, 1);
  assert.equal(store.getState().dollarbucks, 3);

  // L16 marks Grand Finale
  const finale = store.recordLevelCompletion(16, { score: 110, stars: 3, bonusDollarbucks: 15 });
  assert.equal(finale.isGrandFinale, true);
  assert.equal(finale.unlockedNextLevelId, null);
});

// 17. M5: Lossless v1 -> v2 Profile Migration, unlockAllLevels Toggle & v1/v2 Export/Import Round-Trip
await runTest('17. profile.js lossless v1->v2 migration, unlockAllLevels toggle, and strict v1/v2 JSON import', () => {
  assert.equal(Profile.SCHEMA_VERSION, 2);

  const legacyV1 = {
    version: 1,
    mode: 'l2',
    activeScene: 'pavlova',
    bgmEnabled: false,
    voiceEnabled: true,
    dollarbucks: 42,
    totalOrdersCompleted: 19,
    unlockedIds: ['hat_classic', 'hat_french', 'sticker_balloon'],
    equippedHat: 'hat_french',
    activeStickers: ['sticker_balloon'],
    daily: {
      date: '2026-12-09',
      ordersCompleted: 5,
      accurateCounts: 18,
      wordsHeard: ['strawberry', 'bonjour'],
      scenesPlayed: ['bbq', 'pavlova'],
    },
  };

  const mem = new Map([[Profile.STORAGE_KEY, JSON.stringify(legacyV1)]]);
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };

  // Loading v1 seamlessly migrates to v2 without losing any field
  const store = Profile.createProfileStore({ storage, now: () => new Date('2026-12-09T15:00:00Z') });
  const st = store.getState();
  assert.equal(st.version, 2);
  assert.equal(st.dollarbucks, 42);
  assert.equal(st.totalOrdersCompleted, 19);
  assert.equal(st.equippedHat, 'hat_french');
  assert.equal(st.mode, 'l2');
  assert.equal(st.daily.accurateCounts, 18);
  assert.equal(st.activeLevelId, 1);
  assert.equal(st.levelProgress['1'].unlocked, true);
  assert.equal(st.levelProgress['16'].unlocked, false);

  // unlockAllLevels toggle lets parents jump to L16 immediately
  assert.equal(store.setActiveLevel(16), false);
  store.setUnlockAllLevels(true);
  assert.equal(store.isLevelUnlocked(16), true);
  assert.equal(store.setActiveLevel(16), true);
  assert.equal(store.getState().activeLevelId, 16);
  assert.equal(store.getState().activeScene, 'fancy');

  // Export v2 -> import into fresh store
  const exportedV2 = store.exportJSON();
  const store2 = Profile.createProfileStore({ now: () => new Date('2026-12-09T15:00:00Z') });
  assert.equal(store2.importJSON(exportedV2).ok, true);
  assert.equal(store2.getState().activeLevelId, 16);
  assert.equal(store2.getState().unlockAllLevels, true);
  assert.equal(store2.getState().dollarbucks, 42);

  // Importing v1 JSON into v2 store also works losslessly
  assert.equal(store2.importJSON(JSON.stringify(legacyV1)).ok, true);
  assert.equal(store2.getState().version, 2);
  assert.equal(store2.getState().dollarbucks, 42);

  // Invalid v2 stars (> 3) must fail and roll back
  const badV2 = JSON.parse(exportedV2);
  badV2.levelProgress['1'].stars = 9;
  assert.equal(store2.importJSON(JSON.stringify(badV2)).ok, false);
  assert.equal(store2.getState().dollarbucks, 42);
});

// 18. M5: roundToken Stale Async Discard & Swirl Gesture 180ms Throttle + pointerId Lock
await runTest('18. animator.js roundToken stale callback discard and swirlGuard 180ms throttle/pointerId isolation', async () => {
  // 18a. roundToken invalidates stale chomp callbacks after level switch
  const rt = Animator.createRoundTokenGuard();
  const tokA = rt.current();
  let staleCallbackApplied = false;

  const fakeChomp = new Promise((resolve) => setTimeout(resolve, 15));
  // User switches level before chomp finishes -> increments roundToken!
  rt.next();
  await fakeChomp.then(() => {
    if (!rt.isValid(tokA)) return;
    staleCallbackApplied = true;
  });
  assert.equal(staleCallbackApplied, false, 'Stale async callback must be discarded after roundToken increments');

  // 18b. swirlGuard pointerId isolation & 180ms throttle
  let fakeNow = 5000;
  const swirl = Animator.createSwirlGuard({ thresholdPx: 75, throttleMs: 180, now: () => fakeNow });
  swirl.start(101, 0, 0);
  assert.equal(swirl.getActivePointerId(), 101);

  // Different pointerId (second finger on iPad) must be ignored
  assert.equal(swirl.move(202, 120, 0).reason, 'wrong_pointer');

  // First valid swirl triggers!
  assert.equal(swirl.move(101, 90, 0).triggered, true);

  // Immediate wild swipe 40ms later must be throttled (prevents skipping all 3 steps at once!)
  fakeNow += 40;
  const rapid = swirl.move(101, 200, 0);
  assert.equal(rapid.triggered, false);
  assert.equal(rapid.reason, 'throttled');

  // After 180ms cooldown, next swirl triggers cleanly
  fakeNow += 180;
  assert.equal(swirl.move(101, 300, 0).triggered, true);

  // Ending mismatched pointerId does not clear active pointer; ending matching pointer clears it
  assert.equal(swirl.end(202), false);
  assert.equal(swirl.getActivePointerId(), 101);
  assert.equal(swirl.end(101), true);
  assert.equal(swirl.getActivePointerId(), null);
});

const failed = results.filter((r) => !r.ok);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} tests passed.`);
if (failed.length > 0) {
  process.exit(1);
}
