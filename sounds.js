/* ============================================================
   Top&Tanj Slot — Sound Engine
   Pure Web Audio API, no external files required.
   All sounds are synthesised from oscillators and noise.
   ============================================================ */

const SFX = (() => {

  // AudioContext is created lazily on first user interaction
  let ctx    = null;
  let muted  = false;

  /* ── Internal helpers ── */

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /**
   * Play a single oscillator tone with a simple ADSR envelope.
   * @param {number} freq      - Frequency in Hz
   * @param {string} type      - Oscillator type: 'sine'|'triangle'|'sawtooth'|'square'
   * @param {number} vol       - Peak volume (0–1)
   * @param {number} attack    - Attack time in seconds
   * @param {number} sustain   - Sustain duration in seconds
   * @param {number} release   - Release time in seconds
   * @param {number} [delay=0] - Start delay in seconds (for sequencing)
   */
  function tone(freq, type, vol, attack, sustain, release, delay = 0) {
    if (muted) return;
    const c    = getCtx();
    const osc  = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain);
    gain.connect(c.destination);
    osc.type            = type;
    osc.frequency.value = freq;
    const t = c.currentTime + delay;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + attack);
    gain.gain.setValueAtTime(vol, t + attack + sustain);
    gain.gain.linearRampToValueAtTime(0, t + attack + sustain + release);
    osc.start(t);
    osc.stop(t + attack + sustain + release + 0.05);
  }

  /**
   * White-noise burst filtered to a bandpass — used for mechanical click sounds.
   * @param {number} vol   - Peak volume
   * @param {number} dur   - Total duration in seconds
   * @param {number} [delay=0]
   */
  function noise(vol, dur, delay = 0) {
    if (muted) return;
    const c      = getCtx();
    const buf    = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const data   = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src    = c.createBufferSource();
    const gain   = c.createGain();
    const filter = c.createBiquadFilter();
    filter.type            = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value         = 0.5;
    src.buffer = buf;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    const t = c.currentTime + delay;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  /**
   * Play multiple tones simultaneously (a chord).
   * Volume is split evenly across all frequencies.
   */
  function chord(freqs, type, vol, attack, sustain, release, delay = 0) {
    freqs.forEach(f => tone(f, type, vol / freqs.length, attack, sustain, release, delay));
  }

  /* ── Public sound events ── */

  return {

    /** Called when the reels start spinning */
    spinStart() {
      noise(0.15, 0.08);
      tone(180, 'sawtooth', 0.06, 0.01, 0.05, 0.05);
    },

    /**
     * Called when a single reel snaps to its result.
     * Each reel has a slightly different pitch for variety.
     * @param {number} reelIdx - 0, 1, or 2
     */
    reelStop(reelIdx) {
      const freqs = [120, 100, 85];
      noise(0.25, 0.06);
      tone(freqs[reelIdx], 'sine', 0.18, 0.005, 0.04, 0.08);
    },

    /**
     * Exciting ping when a scatter symbol lands.
     * Pitch increases per reel to build anticipation.
     * @param {number} reelIdx - 0, 1, or 2
     */
    scatterLand(reelIdx) {
      const base = [660, 880, 1100][reelIdx];
      tone(base,       'sine',     0.25, 0.005, 0.06, 0.12);
      tone(base * 1.5, 'triangle', 0.12, 0.01,  0.04, 0.10, 0.05);
    },

    /**
     * Low pulsing drone — plays while reel 2 spins in tension mode
     * (first two scatter symbols already landed).
     */
    tension() {
      [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1].forEach(d => {
        tone(60 + d * 8, 'sawtooth', 0.07, 0.05, 0.15, 0.12, d);
      });
    },

    /** Small win — three ascending notes */
    smallWin() {
      tone(523, 'sine', 0.2, 0.01, 0.08, 0.10);
      tone(659, 'sine', 0.2, 0.01, 0.08, 0.10, 0.12);
      tone(784, 'sine', 0.2, 0.01, 0.10, 0.15, 0.24);
    },

    /** Big win (20× or more) — five-note fanfare */
    bigWin() {
      const notes = [523, 659, 784, 1047, 1319];
      notes.forEach((f, i) => {
        tone(f,     'triangle', 0.22, 0.01, 0.10, 0.12, i * 0.13);
        tone(f * 2, 'sine',     0.08, 0.01, 0.06, 0.10, i * 0.13 + 0.02);
      });
    },

    /** Mega win (39× or more) — triumphant sequence with final chord */
    megaWin() {
      const seq = [523, 659, 784, 1047, 784, 1047, 1319];
      seq.forEach((f, i) => {
        tone(f,       'triangle', 0.22, 0.01, 0.10, 0.10, i * 0.11);
        tone(f * 0.5, 'sine',     0.12, 0.01, 0.08, 0.10, i * 0.11);
      });
      chord([523, 659, 784], 'sine', 0.35, 0.02, 0.4, 0.3, seq.length * 0.11);
    },

    /** All three scatters landed — rising arpeggio + bass hit */
    scatterAll() {
      [660, 880, 1100, 1320, 1760].forEach((f, i) => {
        tone(f, 'triangle', 0.2, 0.01, 0.08, 0.12, i * 0.08);
      });
      tone(110, 'sine', 0.3, 0.01, 0.15, 0.2, 0.1);
    },

    /** Free spins bonus round begins */
    freeSpinStart() {
      chord([440, 550, 660], 'triangle', 0.25, 0.02, 0.12, 0.15);
      tone(880, 'sine', 0.15, 0.01, 0.08, 0.15, 0.15);
    },

    /** All free spins used up — victory melody */
    bonusEnd() {
      const seq = [523, 659, 784, 1047, 1319, 1047, 784, 1047, 1319, 1760];
      seq.forEach((f, i) => tone(f, 'triangle', 0.18, 0.01, 0.08, 0.10, i * 0.09));
    },

    /** Near-miss: tension was active but scatter didn't land on R2 */
    nearMiss() {
      tone(300, 'sawtooth', 0.12, 0.01, 0.08, 0.15);
      tone(200, 'sine',     0.10, 0.02, 0.10, 0.20, 0.10);
    },

    /** Subtle UI click for buttons */
    click() {
      tone(1200, 'square', 0.06, 0.005, 0.01, 0.03);
    },

    /* ── Mute control ── */
    setMuted(v) { muted = v; },
    isMuted()   { return muted; },
  };

})();


/* ============================================================
   Sound patches — hook SFX into the game engine via
   MutationObservers and function wrapping, so sounds.js
   stays independent from slot.js.
   ============================================================ */

/* Wrap snapToResult + instantSnap to fire reel-stop sound */
const _origSnapToResult = snapToResult;
window.snapToResult = function (idx, res) {
  SFX.reelStop(idx);
  return _origSnapToResult(idx, res);
};

const _origInstantSnap = instantSnap;
window.instantSnap = function (idx, res) {
  SFX.reelStop(idx);
  return _origInstantSnap(idx, res);
};

/* Wrap startCountUp to choose the right win fanfare */
const _origStartCountUp = startCountUp;
window.startCountUp = function (win, bet) {
  const m = win / bet;
  if      (m >= 39) SFX.megaWin();
  else if (m >= 20) SFX.bigWin();
  else              SFX.smallWin();
  return _origStartCountUp(win, bet);
};

/* Play spin-start sound when spinBtn gets the .spinning class */
new MutationObserver(muts => {
  muts.forEach(() => {
    if (document.getElementById('spinBtn').classList.contains('spinning')) SFX.spinStart();
  });
}).observe(document.getElementById('spinBtn'), { attributes: true, attributeFilter: ['class'] });

/* Play scatter-land sound when each scatter indicator becomes visible */
[0, 1, 2].forEach(idx => {
  new MutationObserver(() => {
    if (document.getElementById('si' + idx).classList.contains('active')) SFX.scatterLand(idx);
  }).observe(document.getElementById('si' + idx), { attributes: true, attributeFilter: ['class'] });
});

/* Tension drone starts when reel 2 gets .tension class */
let _tensionWasActive = false;
new MutationObserver(() => {
  const el = document.getElementById('reel2');
  if (el.classList.contains('tension')) {
    _tensionWasActive = true;
    SFX.tension();
  } else if (_tensionWasActive) {
    _tensionWasActive = false;
    // If si2 is still not active 350ms later → near miss
    setTimeout(() => {
      if (!document.getElementById('si2').classList.contains('active')) SFX.nearMiss();
    }, 350);
  }
}).observe(document.getElementById('reel2'), { attributes: true, attributeFilter: ['class'] });

/* Bonus intro modal open → scatter-all fanfare */
new MutationObserver(() => {
  if (document.getElementById('bonusIntroModal').classList.contains('open')) SFX.scatterAll();
}).observe(document.getElementById('bonusIntroModal'), { attributes: true, attributeFilter: ['class'] });

/* Bonus summary open → victory melody */
new MutationObserver(() => {
  if (document.getElementById('bonusSummaryModal').classList.contains('open')) SFX.bonusEnd();
}).observe(document.getElementById('bonusSummaryModal'), { attributes: true, attributeFilter: ['class'] });

/* Free spin start button plays a chord */
document.getElementById('bonusStartBtn').addEventListener('click', () => SFX.freeSpinStart(), true);

/* Click sounds on standard UI buttons */
['betMinus', 'betPlus', 'maxBetBtn', 'autoBtn', 'bonusStartBtn', 'bonusSummaryClose'].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  const orig = el.onclick;
  el.onclick = function () { SFX.click(); if (orig) orig.call(this); };
});

/* Spin button also plays click (wrapped separately because it toggles stop) */
const _origSpinOnClick = document.getElementById('spinBtn').onclick;
document.getElementById('spinBtn').onclick = function () {
  SFX.click();
  if (_origSpinOnClick) _origSpinOnClick.call(this);
};

/* ── Mute toggle button ── */
document.getElementById('muteBtn').addEventListener('click', () => {
  const nowMuted = !SFX.isMuted();
  SFX.setMuted(nowMuted);
  const btn = document.getElementById('muteBtn');
  btn.innerHTML   = nowMuted ? '🔇 SOUND OFF' : '🔊 SOUND ON';
  btn.style.color = nowMuted ? '#ef9a9a' : '#c9a227';
  if (!nowMuted) SFX.click();
});
