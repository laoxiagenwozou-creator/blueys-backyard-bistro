(function (root) {
  'use strict';

  function base64ToArrayBuffer(b64) {
    const clean = b64.includes(',') ? b64.split(',')[1] : b64;
    if (typeof atob === 'function') {
      const bin = atob(clean);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return bytes.buffer;
    }
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(clean, 'base64');
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    }
    return new ArrayBuffer(0);
  }

  function createAudioEngine(deps) {
    const opts = deps || {};
    const getSoundData = () => opts.soundData || root.SOUND_DATA || {};
    const speechApi =
      opts.speechSynthesis !== undefined
        ? opts.speechSynthesis
        : typeof root.speechSynthesis !== 'undefined'
          ? root.speechSynthesis
          : null;
    const UtteranceCtor =
      opts.UtteranceCtor !== undefined
        ? opts.UtteranceCtor
        : typeof root.SpeechSynthesisUtterance !== 'undefined'
          ? root.SpeechSynthesisUtterance
          : null;
    const setTimer = opts.setTimeoutFn || setTimeout;
    const clearTimer = opts.clearTimeoutFn || clearTimeout;

    let ctx = null;
    let bgmGain = null;
    let sfxGain = null;
    let voiceGain = null;
    let bgmEnabled = true;
    let voiceEnabled = true;
    let bgmTimer = null;
    let bgmStep = 0;

    let voiceToken = 0;
    let isDucked = false;
    let bgmGainLevel = 0.13;
    let activeSources = [];
    let activeCancelCallbacks = [];
    let activeFallbackTimer = null;
    const decodedCache = new Map();

    const BGM_NORMAL_GAIN = 0.13;
    const BGM_DUCKED_GAIN = 0.025;

    // Sunny Queensland backyard marimba melody (Hz)
    const BGM_MELODY = [
      523.25, 659.25, 783.99, 659.25,
      587.33, 659.25, 523.25, 0,
      440.0, 523.25, 659.25, 523.25,
      587.33, 0, 783.99, 659.25,
      523.25, 659.25, 783.99, 880.0,
      783.99, 659.25, 587.33, 0,
      659.25, 587.33, 523.25, 392.0,
      523.25, 0, 0, 0,
    ];
    const BGM_BASS = [
      261.63, 0, 0, 0, 196.0, 0, 0, 0,
      220.0, 0, 0, 0, 196.0, 0, 0, 0,
      261.63, 0, 0, 0, 293.66, 0, 0, 0,
      196.0, 0, 0, 0, 261.63, 0, 0, 0,
    ];

    function ensureContext() {
      if (ctx) {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(() => {});
        }
        return ctx;
      }
      const CtxCtor =
        opts.audioContextFactory ||
        (typeof root.AudioContext !== 'undefined'
          ? root.AudioContext
          : typeof root.webkitAudioContext !== 'undefined'
            ? root.webkitAudioContext
            : null);
      if (!CtxCtor) return null;

      ctx = typeof opts.audioContextFactory === 'function' ? opts.audioContextFactory() : new CtxCtor();
      if (!ctx) return null;

      bgmGain = ctx.createGain();
      bgmGain.gain.value = bgmEnabled ? (isDucked ? BGM_DUCKED_GAIN : BGM_NORMAL_GAIN) : 0;
      bgmGain.connect(ctx.destination);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.38;
      sfxGain.connect(ctx.destination);

      voiceGain = ctx.createGain();
      voiceGain.gain.value = 1.15;
      voiceGain.connect(ctx.destination);

      if (bgmEnabled && !bgmTimer) {
        startBgmLoop();
      }
      return ctx;
    }

    function applyBgmGain(target) {
      bgmGainLevel = target;
      if (!bgmGain || !ctx) return;
      const now = ctx.currentTime || 0;
      if (bgmGain.gain && typeof bgmGain.gain.setTargetAtTime === 'function') {
        bgmGain.gain.setTargetAtTime(target, now, 0.06);
      } else if (bgmGain.gain) {
        bgmGain.gain.value = target;
      }
    }

    function duckBgm() {
      isDucked = true;
      if (bgmEnabled) {
        applyBgmGain(BGM_DUCKED_GAIN);
      }
    }

    function unduckBgm() {
      isDucked = false;
      if (bgmEnabled) {
        applyBgmGain(BGM_NORMAL_GAIN);
      } else {
        applyBgmGain(0);
      }
    }

    function playBgmNote(freq, duration, type, gainVal) {
      if (!ctx || !bgmGain || !freq) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(g);
        g.connect(bgmGain);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_e) {
        // ignore audio scheduling errors in restricted contexts
      }
    }

    function startBgmLoop() {
      if (bgmTimer || !bgmEnabled) return;
      bgmTimer = setInterval(() => {
        if (!bgmEnabled || !ctx || ctx.state === 'suspended') return;
        const idx = bgmStep % BGM_MELODY.length;
        const note = BGM_MELODY[idx];
        const bass = BGM_BASS[idx];
        if (note > 0) {
          playBgmNote(note, 0.24, 'triangle', 0.42);
        }
        if (bass > 0) {
          playBgmNote(bass, 0.42, 'sine', 0.28);
        }
        bgmStep = (bgmStep + 1) % BGM_MELODY.length;
      }, 270);
    }

    function stopBgmLoop() {
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
    }

    function setBgmEnabled(enabled) {
      bgmEnabled = Boolean(enabled);
      if (bgmEnabled) {
        ensureContext();
        applyBgmGain(isDucked ? BGM_DUCKED_GAIN : BGM_NORMAL_GAIN);
        startBgmLoop();
      } else {
        applyBgmGain(0);
        stopBgmLoop();
      }
    }

    function setVoiceEnabled(enabled) {
      voiceEnabled = Boolean(enabled);
      if (!voiceEnabled) {
        stopVoice();
      }
    }

    function stopVoice() {
      voiceToken += 1;
      try {
        if (activeFallbackTimer) {
          clearTimer(activeFallbackTimer);
          activeFallbackTimer = null;
        }
        while (activeSources.length > 0) {
          const src = activeSources.pop();
          try {
            if (typeof src.stop === 'function') src.stop();
            if (typeof src.pause === 'function') src.pause();
          } catch (_e) {
            // ignore
          }
        }
        if (speechApi && typeof speechApi.cancel === 'function') {
          try {
            speechApi.cancel();
          } catch (_e) {
            // ignore
          }
        }
        while (activeCancelCallbacks.length > 0) {
          const fn = activeCancelCallbacks.pop();
          try {
            fn();
          } catch (_e) {
            // ignore
          }
        }
      } finally {
        unduckBgm();
      }
    }

    function decodeClip(key, dataUri) {
      if (decodedCache.has(key)) {
        return Promise.resolve(decodedCache.get(key));
      }
      const audioCtx = ensureContext();
      if (!audioCtx || typeof audioCtx.decodeAudioData !== 'function') {
        return Promise.resolve(null);
      }
      const ab = base64ToArrayBuffer(dataUri);
      if (!ab || ab.byteLength === 0) return Promise.resolve(null);
      return new Promise((resolve) => {
        try {
          const p = audioCtx.decodeAudioData(
            ab.slice(0),
            (buf) => {
              decodedCache.set(key, buf);
              resolve(buf);
            },
            () => resolve(null)
          );
          if (p && typeof p.then === 'function') {
            p.then((buf) => {
              decodedCache.set(key, buf);
              resolve(buf);
            }).catch(() => resolve(null));
          }
        } catch (_e) {
          resolve(null);
        }
      });
    }

    function computeTrimmedSpan(buffer) {
      const total = buffer && typeof buffer.duration === 'number' ? buffer.duration : 1.0;
      if (!buffer || typeof buffer.getChannelData !== 'function' || !buffer.sampleRate) {
        return { offset: 0, duration: total };
      }
      const data = buffer.getChannelData(0);
      const len = data.length;
      if (!len) return { offset: 0, duration: total };
      const thresh = 0.01;
      let first = 0;
      while (first < len && Math.abs(data[first]) < thresh) first += 16;
      let last = len - 1;
      while (last > first && Math.abs(data[last]) < thresh) last -= 16;
      const sr = buffer.sampleRate;
      const offset = Math.max(0, first / sr - 0.03);
      const end = Math.min(total, last / sr + 0.06);
      const duration = Math.max(0.08, end - offset);
      return { offset, duration };
    }

    function playSingleClip(key, dataUri, token) {
      return new Promise((resolve) => {
        if (token !== voiceToken) {
          resolve(false);
          return;
        }
        const audioCtx = ensureContext();
        if (audioCtx && typeof audioCtx.createBufferSource === 'function') {
          decodeClip(key, dataUri).then((buffer) => {
            if (token !== voiceToken) {
              resolve(false);
              return;
            }
            if (!buffer) {
              resolve(false);
              return;
            }
            try {
              const source = audioCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(voiceGain || audioCtx.destination);
              activeSources.push(source);
              const span = computeTrimmedSpan(buffer);
              let settled = false;
              const finish = (ok) => {
                if (settled) return;
                settled = true;
                resolve(ok);
              };
              const durMs = Math.max(300, Math.ceil(span.duration * 1000) + 380);
              const t = setTimer(() => finish(true), durMs);
              activeCancelCallbacks.push(() => {
                clearTimer(t);
                finish(false);
              });
              source.onended = () => {
                clearTimer(t);
                finish(true);
              };
              if (span.offset > 0 || span.duration < (buffer.duration || 0)) {
                source.start(0, span.offset, span.duration);
              } else {
                source.start(0);
              }
            } catch (_e) {
              resolve(false);
            }
          });
          return;
        }

        // Fallback HTMLAudio if AudioContext unavailable
        if (typeof root.Audio === 'function') {
          try {
            const el = new root.Audio(dataUri.startsWith('data:') ? dataUri : `data:audio/mpeg;base64,${dataUri}`);
            activeSources.push(el);
            let done = false;
            const finish = (ok) => {
              if (done) return;
              done = true;
              resolve(ok);
            };
            const t = setTimer(() => finish(true), 4000);
            el.onended = () => {
              clearTimer(t);
              finish(true);
            };
            el.onerror = () => {
              clearTimer(t);
              finish(false);
            };
            const pr = el.play();
            if (pr && typeof pr.catch === 'function') {
              pr.catch(() => {
                clearTimer(t);
                finish(false);
              });
            }
          } catch (_e) {
            resolve(false);
          }
          return;
        }
        resolve(false);
      });
    }

    function pickSpeechVoice(voiceProfile) {
      if (!speechApi || typeof speechApi.getVoices !== 'function') return null;
      const voices = speechApi.getVoices() || [];
      if (!voices.length) return null;
      if (voiceProfile === 'dad') {
        return (
          voices.find((v) => /en-AU/i.test(v.lang) && /william|gordon|lee|male/i.test(v.name)) ||
          voices.find((v) => /en-AU/i.test(v.lang)) ||
          voices.find((v) => /^en/i.test(v.lang)) ||
          null
        );
      }
      if (voiceProfile === 'mum') {
        return (
          voices.find((v) => /en-AU/i.test(v.lang) && /natasha|karen|catherine|hayley|female/i.test(v.name)) ||
          voices.find((v) => /en-AU/i.test(v.lang)) ||
          voices.find((v) => /^en/i.test(v.lang)) ||
          null
        );
      }
      return (
        voices.find((v) => /en-(AU|US|GB)/i.test(v.lang) && /ana|samantha|karen|victoria|female/i.test(v.name)) ||
        voices.find((v) => /en-AU/i.test(v.lang)) ||
        voices.find((v) => /^en/i.test(v.lang)) ||
        null
      );
    }

    function speakWithSynthesis(text, options, token) {
      return new Promise((resolve) => {
        if (!text || !speechApi || !UtteranceCtor || token !== voiceToken) {
          resolve({ source: 'none', completed: false });
          return;
        }
        try {
          if (typeof speechApi.cancel === 'function') {
            speechApi.cancel();
          }
          const utt = new UtteranceCtor(text);
          utt.lang = options.voiceProfile === 'dad' || options.voiceProfile === 'mum' ? 'en-AU' : 'en-US';
          utt.rate = typeof options.rate === 'number' ? options.rate : 0.9;
          utt.pitch = options.voiceProfile === 'dad' ? 0.92 : options.voiceProfile === 'mum' ? 1.04 : 1.12;
          const voice = pickSpeechVoice(options.voiceProfile);
          if (voice) utt.voice = voice;

          let settled = false;
          const finish = (reason) => {
            if (settled) return;
            settled = true;
            if (activeFallbackTimer) {
              clearTimer(activeFallbackTimer);
              activeFallbackTimer = null;
            }
            resolve({ source: 'speechSynthesis', completed: true, reason });
          };

          const safetyMs =
            typeof options.safetyTimeoutMs === 'number'
              ? options.safetyTimeoutMs
              : Math.max(2200, text.length * 105 + 1600);

          activeFallbackTimer = setTimer(() => {
            if (token === voiceToken && speechApi && typeof speechApi.cancel === 'function') {
              try {
                speechApi.cancel();
              } catch (_e) {
                // ignore
              }
            }
            finish('safety_timeout');
          }, safetyMs);

          activeCancelCallbacks.push(() => finish('cancelled'));

          utt.onend = () => finish('onend');
          utt.onerror = () => finish('onerror');
          speechApi.speak(utt);
        } catch (_e) {
          resolve({ source: 'speechSynthesis', completed: false, reason: 'exception' });
        }
      });
    }

    async function speak(options) {
      const optsObj = typeof options === 'string' ? { text: options } : options || {};
      if (!voiceEnabled) {
        return { source: 'muted', token: voiceToken, cancelled: false };
      }

      stopVoice();
      const myToken = voiceToken;
      duckBgm();

      const soundData = getSoundData();
      const clips = Array.isArray(optsObj.clips) ? optsObj.clips.filter(Boolean) : [];
      const allClipsAvailable = clips.length > 0 && clips.every((k) => Boolean(soundData[k]));

      if (allClipsAvailable) {
        let playedCount = 0;
        let allPlayed = true;
        for (const key of clips) {
          if (myToken !== voiceToken) {
            return { source: 'sound_data', token: myToken, cancelled: true, playedCount };
          }
          const ok = await playSingleClip(key, soundData[key], myToken);
          if (!ok) {
            allPlayed = false;
            break;
          }
          playedCount += 1;
        }
        if (allPlayed) {
          if (myToken === voiceToken) unduckBgm();
          return { source: 'sound_data', token: myToken, cancelled: myToken !== voiceToken, playedCount };
        }
      }

      if (myToken !== voiceToken) {
        return { source: 'cancelled', token: myToken, cancelled: true };
      }

      const synthRes = await speakWithSynthesis(optsObj.text || '', optsObj, myToken);
      if (myToken === voiceToken) {
        unduckBgm();
      }
      return {
        ...synthRes,
        token: myToken,
        cancelled: myToken !== voiceToken,
      };
    }

    // ---- Tactile Synthesized SFX ----
    function playTone(freq, startOffset, duration, type, volume, endFreq) {
      const audioCtx = ensureContext();
      if (!audioCtx || !sfxGain) return;
      try {
        const t0 = audioCtx.currentTime + (startOffset || 0);
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        if (endFreq) {
          osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
        }
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(volume || 0.4, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(g);
        g.connect(sfxGain);
        osc.start(t0);
        osc.stop(t0 + duration + 0.02);
      } catch (_e) {
        // ignore
      }
    }

    function playPop(stepIndex) {
      const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0];
      const base = scale[(Math.max(0, stepIndex || 0)) % scale.length];
      playTone(base * 0.72, 0, 0.14, 'sine', 0.52, base * 1.18);
      playTone(base * 1.5, 0.02, 0.09, 'triangle', 0.2, base * 1.6);
    }

    function playRemove() {
      playTone(520, 0, 0.13, 'sine', 0.4, 290);
    }

    function playBell() {
      // Classic bright restaurant desk bell "Ding!"
      playTone(1318.5, 0, 0.9, 'sine', 0.55);
      playTone(2637.0, 0, 0.65, 'sine', 0.25);
      playTone(3951.0, 0, 0.35, 'triangle', 0.12);
    }

    function playCoin() {
      playTone(987.77, 0, 0.14, 'triangle', 0.45);
      playTone(1318.5, 0.09, 0.28, 'triangle', 0.5);
    }

    function playPhoneRing() {
      for (let i = 0; i < 2; i++) {
        const base = i * 0.34;
        playTone(880, base, 0.12, 'triangle', 0.42);
        playTone(1108.73, base + 0.06, 0.12, 'triangle', 0.38);
        playTone(880, base + 0.13, 0.12, 'triangle', 0.42);
      }
    }

    function playFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        playTone(f, idx * 0.095, 0.34, 'triangle', 0.45);
      });
    }

    function playKiss() {
      playTone(420, 0, 0.12, 'sine', 0.45, 980);
      playTone(1174.66, 0.12, 0.26, 'triangle', 0.36);
      playTone(1567.98, 0.2, 0.32, 'sine', 0.28);
    }

    function playGentleHint() {
      playTone(440, 0, 0.16, 'triangle', 0.32);
      playTone(523.25, 0.12, 0.2, 'triangle', 0.32);
    }

    function playCrack() {
      // Crisp cookie crunch + happy sparkle chime
      playTone(190, 0, 0.05, 'sawtooth', 0.35, 95);
      playTone(320, 0.04, 0.05, 'square', 0.25, 140);
      playTone(783.99, 0.09, 0.2, 'triangle', 0.42);
      playTone(1046.5, 0.16, 0.28, 'sine', 0.45);
    }

    function playStickerSfx(stickerId) {
      if (stickerId === 'sticker_balloon') {
        playTone(260, 0, 0.14, 'sine', 0.45, 560);
        playTone(520, 0.12, 0.12, 'sine', 0.36, 390);
      } else if (stickerId === 'sticker_flamingo') {
        playTone(680, 0, 0.11, 'triangle', 0.38, 920);
        playTone(880, 0.11, 0.14, 'triangle', 0.36, 620);
      } else if (stickerId === 'sticker_gnome') {
        playTone(523.25, 0, 0.09, 'triangle', 0.38);
        playTone(659.25, 0.08, 0.09, 'triangle', 0.38);
        playTone(783.99, 0.16, 0.14, 'triangle', 0.4);
      } else if (stickerId === 'sticker_garland' || stickerId === 'sticker_rainbow') {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
          playTone(f, idx * 0.055, 0.22, 'sine', 0.32);
        });
      } else if (stickerId === 'sticker_butterfly') {
        playTone(784, 0, 0.1, 'sine', 0.3, 1175);
        playTone(1175, 0.09, 0.12, 'sine', 0.28, 988);
      } else if (stickerId === 'sticker_unicorn') {
        playTone(340, 0, 0.12, 'sawtooth', 0.26, 720);
        playTone(680, 0.11, 0.15, 'triangle', 0.32, 460);
      } else if (stickerId === 'sticker_trophy') {
        playFanfare();
      } else {
        playPop(3);
      }
    }

    // ---- M4 Cooking Mini-Mechanics & Theatre SFX ----
    function playChomp(biteIdx) {
      const pitch = 210 + ((biteIdx || 0) % 3) * 35;
      playTone(pitch, 0, 0.06, 'sawtooth', 0.38, 90);
      playTone(pitch * 1.9, 0.04, 0.07, 'triangle', 0.34, pitch * 0.8);
    }

    function playPokeBoing() {
      playTone(300, 0, 0.13, 'sine', 0.45, 680);
      playTone(640, 0.11, 0.12, 'triangle', 0.32, 490);
    }

    function playSaladToss() {
      playTone(420, 0, 0.08, 'triangle', 0.3, 760);
      playTone(580, 0.07, 0.1, 'sine', 0.32, 920);
      playTone(760, 0.14, 0.08, 'triangle', 0.26, 600);
    }

    function playCreamPipe() {
      playTone(290, 0, 0.18, 'sine', 0.36, 540);
      playTone(440, 0.08, 0.16, 'triangle', 0.22, 620);
    }

    function playSprinkles() {
      [880, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
        playTone(f, idx * 0.05, 0.18, 'sine', 0.3);
      });
    }

    function playSizzle() {
      playTone(1200, 0, 0.09, 'sawtooth', 0.14, 1800);
      playTone(1650, 0.08, 0.11, 'sawtooth', 0.12, 1100);
      playTone(880, 0.16, 0.18, 'triangle', 0.25, 1318.5);
    }

    function playWokFlame() {
      playTone(160, 0, 0.16, 'sawtooth', 0.34, 420);
      playTone(520, 0.08, 0.14, 'triangle', 0.32, 840);
    }

    function playBoxFold() {
      playTone(380, 0, 0.07, 'triangle', 0.34, 240);
      playTone(620, 0.08, 0.11, 'triangle', 0.36, 780);
    }

    function playWaterSplash() {
      playTone(520, 0, 0.09, 'sine', 0.36, 1180);
      playTone(740, 0.07, 0.11, 'sine', 0.32, 1460);
      playTone(980, 0.15, 0.12, 'triangle', 0.24, 660);
    }

    function playSpicySteam() {
      playTone(320, 0, 0.24, 'sawtooth', 0.32, 920);
      playTone(880, 0.18, 0.22, 'triangle', 0.3, 440);
    }

    function getDebugState() {
      return {
        bgmEnabled,
        voiceEnabled,
        isDucked,
        bgmGainLevel,
        voiceToken,
      };
    }

    function destroy() {
      stopVoice();
      stopBgmLoop();
    }

    return {
      unlock: ensureContext,
      setBgmEnabled,
      setVoiceEnabled,
      duckBgm,
      unduckBgm,
      speak,
      stopVoice,
      destroy,
      playPop,
      playRemove,
      playBell,
      playCoin,
      playPhoneRing,
      playFanfare,
      playKiss,
      playGentleHint,
      playCrack,
      playStickerSfx,
      playChomp,
      playPokeBoing,
      playSaladToss,
      playCreamPipe,
      playSprinkles,
      playSizzle,
      playWokFlame,
      playBoxFold,
      playWaterSplash,
      playSpicySteam,
      getDebugState,
    };
  }

  const api = {
    createAudioEngine,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.BlueyAudio = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
