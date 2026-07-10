/* ============================================================
   Top&Tanj Slot — Game Logic
   27-Ways slot engine.
   Depends on: images.js (IMG) being loaded first.
   ============================================================ */

/* ════════════════════════════════
   SYMBOL DEFINITIONS
   reel: null  → appears on all reels (normal symbol)
   reel: 0/1/2 → scatter, only spawns on that reel
   mult: multiplier per winning line (× bet per line)
   ════════════════════════════════ */
const SYMS = [
  { id: 'tope',     name: 'Tope',        img: IMG.tope,     mult: 40, reel: null },
  { id: 'tanjula',  name: 'Tanjula',     img: IMG.tanjula,  mult: 40, reel: null },
  { id: 'mariamo',  name: 'Mariamo',     img: IMG.mariamo,  mult: 20, reel: null },
  { id: 'feyki',    name: 'Feiqo',       img: IMG.feyki,    mult: 20, reel: null },
  { id: 'limuzini', name: 'Limuzini',    img: IMG.limuzini, mult: 10, reel: null },
  { id: 'sabagiro', name: 'Sabagiro',    img: IMG.sabagiro, mult: 10, reel: null },
  { id: 'taiguli',  name: 'Taiguli',     img: IMG.taiguli,  mult:  5, reel: null },
  // Scatter symbols — each locked to one reel
  { id: 'piva',     name: 'Beer',        img: IMG.piva,     mult:  0, reel: 0 },
  { id: 'yava',     name: 'Coffee',      img: IMG.yava,     mult:  0, reel: 1 },
  { id: 'pivyava',  name: 'BeerCoffee',  img: IMG.pivyava,  mult:  0, reel: 2 },
];

/** Returns true if symbol is a scatter (reel-locked) */
const isScatterSym = s => s.reel !== null;

/* ── Bet levels ── */
const BETS = [0.15, 0.30, 0.60, 1.00, 2.00, 5.00];

/* ── Symbol height fallback in pixels. The real height comes from CSS
      (.symbol is 120px on desktop, 105px on tablet, 90px on mobile) and is
      measured from the rendered strip wherever it matters, so the JS follows
      whichever media-query breakpoint is active. ── */
const SYM_H = 120;

/* ════════════════════════════════
   GAME STATE
   ════════════════════════════════ */
let betIdx      = 0;        // index into BETS[]
let balance     = 1000;     // player balance
let spinning    = false;    // true while reels are in motion
let inBonus     = false;    // true during free-spins round
let freeSpins   = 0;        // remaining free spins
let bonusTotalWin = 0;      // accumulated winnings during bonus

let autoCount   = 0;        // remaining auto-spins (999999 = unlimited)
let autoTimer   = null;     // setTimeout handle for next auto-spin

let countTimer   = null;    // setInterval for win count-up animation
let countingUp   = false;
let pendingWin   = 0;       // win amount currently being counted up

let bigwinTimer   = null;   // timeout that hides the big-win overlay
let winFlashTimer = null;   // timeout that hides the win flash
let msgTimer      = null;   // timeout that hides a showMsg() notice
let hasResult     = false;  // strips are snapped to a result (vs initial random fill)

// Per-reel state for the current spin
let stopFns  = [null, null, null]; // functions to stop each reel's visual loop
let reelDone = [false, false, false]; // has each reel snapped to its result?
let stopNow  = false; // when true, all delay() calls resolve immediately

/* ════════════════════════════════
   REEL POOLS
   Each reel gets a weighted pool of symbols.
   Higher-value symbols appear less often.
   ════════════════════════════════ */
function buildPool(reelIdx) {
  const pool = [];
  // Normal symbols with frequency weighting
  SYMS.filter(s => s.reel === null).forEach(s => {
    const weight = s.mult >= 40 ? 2 : s.mult >= 20 ? 4 : s.mult >= 10 ? 6 : 10;
    for (let i = 0; i < weight; i++) pool.push(s);
  });
  // Scatter for this reel (lower weight → less frequent)
  SYMS.filter(s => s.reel === reelIdx).forEach(s => {
    for (let i = 0; i < 4; i++) pool.push(s);
  });
  return pool;
}
const POOLS = [0, 1, 2].map(buildPool);

/* DOM references to the three reel strips */
const strips = [0, 1, 2].map(i => document.getElementById('strip' + i));

/** Rendered height of one symbol row — follows the active CSS breakpoint */
function symH() {
  const el = strips[0].firstElementChild;
  return (el && el.offsetHeight) || SYM_H;
}

/* ════════════════════════════════
   SYMBOL DOM HELPERS
   ════════════════════════════════ */

/** Create a symbol <div> with its image and data attribute */
function mkSym(sym) {
  const div = document.createElement('div');
  div.className  = 'symbol' + (isScatterSym(sym) ? ' is-scatter' : '');
  div.dataset.id = sym.id;
  const img      = document.createElement('img');
  img.src        = sym.img;
  img.alt        = sym.name;
  img.decoding   = 'async'; // keep image decode off the main thread during spins
  div.appendChild(img);
  return div;
}

/** Fill a reel strip with random symbols for the idle state */
function initStrip(idx) {
  const s = strips[idx];
  s.innerHTML = '';
  for (let k = 0; k < 20; k++) {
    s.appendChild(mkSym(POOLS[idx][Math.floor(Math.random() * POOLS[idx].length)]));
  }
  s.style.transform = 'translateY(0)';
}
[0, 1, 2].forEach(initStrip);

/* ════════════════════════════════
   RESULT GENERATION
   ════════════════════════════════ */

/**
 * Generate 3 visible symbols for a reel.
 * Ensures at most 1 scatter per reel column.
 */
function genResult(reelIdx) {
  const pool  = POOLS[reelIdx];
  const nonSc = pool.filter(s => !isScatterSym(s));
  let arr = [0, 1, 2].map(() => pool[Math.floor(Math.random() * pool.length)]);
  // If more than one scatter snuck in, replace extras with non-scatter symbols
  let scCount = arr.filter(s => isScatterSym(s)).length;
  if (scCount > 1) {
    let replaced = 0;
    arr = arr.map(s => {
      if (isScatterSym(s) && replaced < scCount - 1) { replaced++; return nonSc[Math.floor(Math.random() * nonSc.length)]; }
      return s;
    });
  }
  return arr;
}

/**
 * Like genResult but NEVER includes scatter symbols.
 * Used during the bonus round to prevent re-triggering.
 */
function genResultNoScatter(reelIdx) {
  const pool = POOLS[reelIdx].filter(s => !isScatterSym(s));
  return [0, 1, 2].map(() => pool[Math.floor(Math.random() * pool.length)]);
}

/* ════════════════════════════════
   VISUAL SPIN (rAF loop)
   Runs independently for each reel until stop() is called.
   ════════════════════════════════ */

/**
 * Start a reel spinning visually (infinite scroll loop).
 * @returns {Function} stop — call this to halt the loop
 */
function startVisualSpin(idx) {
  const s    = strips[idx];
  const pool = POOLS[idx];

  // Build one block of random symbols, then append the same block again.
  // Jumping back by exactly one block height shows identical pixels, so the
  // scroll loops forever without the visible cut a mid-spin rebuild caused.
  const BLOCK = 15;
  const block = [];
  for (let i = 0; i < BLOCK; i++) block.push(pool[Math.floor(Math.random() * pool.length)]);
  s.innerHTML = '';
  block.concat(block).forEach(sym => s.appendChild(mkSym(sym)));
  s.style.transition = 'none';
  s.style.transform  = 'translateY(0)';

  const h      = symH(); // measured after the fill so the rows have rendered
  const blockH = BLOCK * h;
  const speed  = Math.max(8, Math.round(14 * h / 120)); // px per frame, scaled to row height

  let alive  = true;
  let offset = 0;

  (function tick() {
    if (!alive) return;
    offset -= speed;
    if (offset <= -blockH) offset += blockH; // seamless wrap
    s.style.transform = `translateY(${offset}px)`;
    requestAnimationFrame(tick);
  })();

  return () => { alive = false; };
}

/* ════════════════════════════════
   REEL SNAP ANIMATIONS
   ════════════════════════════════ */

/**
 * Smoothly decelerate a reel to its final result (animated).
 * Rebuilds the strip, positions it above visible area, then
 * CSS-transitions it into place.
 */
function snapToResult(idx, resSyms) {
  return new Promise(resolve => {
    const s    = strips[idx];
    const pool = POOLS[idx];
    // Build: 6 random rows above, then the 3 result rows, then 3 below
    s.style.transition = 'none';
    s.style.transform  = 'translateY(0)';
    s.innerHTML = '';
    for (let i = 0; i < 6; i++) s.appendChild(mkSym(pool[Math.floor(Math.random() * pool.length)]));
    resSyms.forEach(sym => s.appendChild(mkSym(sym)));
    for (let i = 0; i < 3; i++) s.appendChild(mkSym(pool[Math.floor(Math.random() * pool.length)]));
    const h      = symH(); // measured now — the CSS breakpoint may differ from SYM_H
    const finalY = -(6 * h);
    hasResult    = true;
    // Force reflow, jump to slightly above final, then animate down
    s.getBoundingClientRect();
    requestAnimationFrame(() => {
      s.style.transform = `translateY(${-(2 * h)}px)`;
      s.getBoundingClientRect();
      requestAnimationFrame(() => {
        s.style.transition = 'transform 280ms cubic-bezier(0.25,1,0.4,1)';
        s.style.transform  = `translateY(${finalY}px)`;
        setTimeout(resolve, 300);
      });
    });
  });
}

/**
 * Instantly place a reel at its result with no animation.
 * Used when the player presses STOP during a spin.
 */
function instantSnap(idx, resSyms) {
  const s    = strips[idx];
  const pool = POOLS[idx];
  s.style.transition = 'none';
  s.innerHTML = '';
  for (let i = 0; i < 6; i++) s.appendChild(mkSym(pool[Math.floor(Math.random() * pool.length)]));
  resSyms.forEach(sym => s.appendChild(mkSym(sym)));
  for (let i = 0; i < 3; i++) s.appendChild(mkSym(pool[Math.floor(Math.random() * pool.length)]));
  hasResult = true;
  s.style.transform = `translateY(${-(6 * symH())}px)`;
}

/* ════════════════════════════════
   TIMING UTILITY
   ════════════════════════════════ */

/**
 * Wait for `ms` milliseconds, but resolve immediately if
 * stopNow becomes true (player pressed STOP).
 */
function delay(ms) {
  return new Promise(resolve => {
    if (stopNow) { resolve(); return; }
    const t  = setTimeout(resolve, ms);
    const iv = setInterval(() => { if (stopNow) { clearTimeout(t); clearInterval(iv); resolve(); } }, 16);
    setTimeout(() => clearInterval(iv), ms + 50);
  });
}

/* ════════════════════════════════
   27-WAYS WIN CALCULATION
   For each non-scatter symbol, count occurrences in each reel.
   Winning lines = count_R0 × count_R1 × count_R2
   Win = lines × symbol_mult × bet_per_line
   ════════════════════════════════ */
function calcWin(reelResults, bet) {
  let total   = 0;
  let details = [];

  SYMS.filter(s => !isScatterSym(s) && s.mult > 0).forEach(sym => {
    const c0 = reelResults[0].filter(s => s.id === sym.id).length;
    const c1 = reelResults[1].filter(s => s.id === sym.id).length;
    const c2 = reelResults[2].filter(s => s.id === sym.id).length;
    if (c0 && c1 && c2) {
      const lines = c0 * c1 * c2;
      const win   = +(lines * sym.mult * bet).toFixed(2);
      total = +(total + win).toFixed(2);
      details.push({ sym, lines, win });
    }
  });

  return { total, details };
}

/** Returns true if any symbol in arr has the given id */
function hasSc(arr, id) { return arr.some(s => s.id === id); }

/* ════════════════════════════════
   WIN COUNT-UP ANIMATION
   Animates the Win display from 0 to the win amount over ~1.6s.
   If the player spins again it skips to the final value.
   ════════════════════════════════ */

function startCountUp(win, bet) {
  pendingWin  = win;
  countingUp  = true;
  const wd    = document.getElementById('winDisplay');
  clearTimeout(msgTimer); // a pending showMsg() hide-timer must not clip the win text
  document.getElementById('winText').textContent = 'WIN ₾' + win.toFixed(2);
  document.getElementById('winText').classList.add('visible');
  wd.classList.add('counting');

  let step = 0;
  const steps = 50;
  const dur   = 1600;
  clearInterval(countTimer);
  countTimer = setInterval(() => {
    step++;
    // Ease-out curve so it slows down near the end
    wd.textContent = (win * (1 - Math.pow(1 - step / steps, 2))).toFixed(2);
    if (step >= steps) finishCountUp(win);
  }, dur / steps);

  // Show big-win overlay for large multipliers
  const mult = win / bet;
  if (mult >= 20) {
    document.getElementById('bigwinTitle').textContent  = mult >= 39 ? '🏆 MEGA WIN!' : '💎 BIG WIN!';
    document.getElementById('bigwinAmount').textContent = '₾' + win.toFixed(2);
    document.getElementById('bigwinOverlay').classList.add('open');
    // Clear the previous big win's hide-timer so it can't close this overlay early
    clearTimeout(bigwinTimer);
    bigwinTimer = setTimeout(() => document.getElementById('bigwinOverlay').classList.remove('open'), 3200);
  }
}

function finishCountUp(win) {
  clearInterval(countTimer);
  countingUp = false;
  pendingWin = 0;
  document.getElementById('winDisplay').textContent = (win || 0).toFixed(2);
  document.getElementById('winDisplay').classList.remove('counting');
}

/** Jump to final win value immediately (called when a new spin starts) */
function skipCountUp() {
  if (countingUp && pendingWin > 0) finishCountUp(pendingWin);
}

/* ════════════════════════════════
   MODAL HELPERS
   ════════════════════════════════ */
function showModal(id) { document.getElementById(id).classList.add('open'); }
function hideModal(id) { document.getElementById(id).classList.remove('open'); }

/** Returns a Promise that resolves when the given button is clicked */
function waitBtn(btnId) {
  return new Promise(resolve => {
    // addEventListener (not onclick) — sounds.js wraps these buttons' onclick
    // for the click sound, and assigning onclick here would destroy that wrapper.
    document.getElementById(btnId).addEventListener('click', () => resolve(), { once: true });
  });
}

/* ════════════════════════════════
   CORE SPIN FUNCTION
   Orchestrates one full spin cycle:
     1. Deduct bet / decrement free-spin count
     2. Generate results
     3. Start all 3 reels spinning simultaneously
     4. Stop R0 → R1 → R2 sequentially (with tension on R2 if 2 scatters)
     5. Evaluate win using 27-ways logic
     6. Handle scatter trigger or bonus continuation
   ════════════════════════════════ */
async function doSpin() {
  if (spinning) return;

  const bet = BETS[betIdx];

  // Balance check (not needed during bonus — free spins are free)
  if (!inBonus && freeSpins <= 0 && balance < bet) {
    showMsg('Balance is too low!');
    stopAuto(); // otherwise a running auto-spin stalls with the button stuck on "STOP (n)"
    return;
  }

  // ── Setup ──
  spinning  = true;
  stopNow   = false;
  stopFns   = [null, null, null];
  reelDone  = [false, false, false];

  // Reset UI state from previous spin
  skipCountUp(); // a still-running count-up would keep writing the old win into the display
  document.getElementById('winDisplay').textContent = '0.00';
  document.getElementById('linesWon').textContent   = '';
  document.getElementById('winText').classList.remove('visible');
  document.getElementById('bonusText').classList.remove('visible');
  document.getElementById('winFlash').classList.remove('active');
  document.getElementById('bigwinOverlay').classList.remove('open');
  document.querySelectorAll('.symbol.winning-sym').forEach(el => el.classList.remove('winning-sym'));
  [0, 1, 2].forEach(i => {
    document.getElementById('si' + i).classList.remove('active');
    document.getElementById('reel' + i).classList.remove('tension');
  });

  // SPIN button becomes STOP during the spin
  const sb = document.getElementById('spinBtn');
  sb.classList.add('spinning');
  sb.textContent = '⏹ STOP';
  sb.disabled    = false; // always tappable to stop

  if (inBonus) {
    // During bonus: controls locked except STOP
    ['betMinus', 'betPlus', 'maxBetBtn', 'autoBtn'].forEach(id => document.getElementById(id).disabled = true);
    freeSpins--;
    updateFreeSpins();
  } else {
    balance = +(balance - bet).toFixed(2);
    ['betMinus', 'betPlus', 'maxBetBtn'].forEach(id => document.getElementById(id).disabled = true);
  }
  updateDisplays();

  // ── Generate results upfront ──
  let rr; // rr[reelIdx] = array of 3 symbols shown in that reel

  if (inBonus) {
    // Bonus: guaranteed win on a random row, no scatters anywhere
    const nonScSyms = SYMS.filter(s => !isScatterSym(s) && s.mult > 0);
    const winSym    = nonScSyms[Math.floor(Math.random() * nonScSyms.length)];
    const winRow    = Math.floor(Math.random() * 3);
    rr = [0, 1, 2].map(ri => {
      const arr  = genResultNoScatter(ri);
      arr[winRow] = winSym; // force a match on winRow across all 3 reels
      return arr;
    });
  } else {
    rr = [0, 1, 2].map(ri => genResult(ri));
  }

  // Pre-compute scatter positions for tension logic
  const sc0 = hasSc(rr[0], 'piva');
  const sc1 = hasSc(rr[1], 'yava');
  const sc2 = hasSc(rr[2], 'pivyava');

  // ── Start all 3 reels spinning simultaneously ──
  stopFns[0] = startVisualSpin(0);
  stopFns[1] = startVisualSpin(1);
  stopFns[2] = startVisualSpin(2);

  /** Stop one reel: halt visual loop then snap to result */
  async function stopReel(idx, instant = false) {
    if (reelDone[idx]) return;
    reelDone[idx] = true;
    if (stopFns[idx]) { stopFns[idx](); stopFns[idx] = null; }
    if (instant || stopNow) instantSnap(idx, rr[idx]);
    else                    await snapToResult(idx, rr[idx]);
  }

  // ── Reel 0: stop after 300ms ──
  await delay(300);
  await stopReel(0, stopNow);
  if (sc0) document.getElementById('si0').classList.add('active');

  // ── Reel 1: stop 300ms after reel 0 ──
  await delay(stopNow ? 0 : 300);
  await stopReel(1, stopNow);
  if (sc1) document.getElementById('si1').classList.add('active');

  // ── Reel 2: tension delay if 2 scatters already landed ──
  if (!stopNow) {
    if (sc0 && sc1) {
      // Add red glow to build tension
      document.getElementById('reel2').classList.add('tension');
      // Spin longer if scatter IS coming (sc2=true) to maximise anticipation
      await delay(sc2 ? 2400 : 1900);
    } else {
      await delay(300);
    }
  }
  document.getElementById('reel2').classList.remove('tension');
  await stopReel(2, stopNow);
  if (sc2) document.getElementById('si2').classList.add('active');
  stopNow = false;

  // ── Evaluate results ──
  const isScatterTrigger = !inBonus && sc0 && sc1 && sc2;
  const { total: win, details } = calcWin(rr, bet);

  if (win > 0) {
    balance = +(balance + win).toFixed(2);
    if (inBonus) bonusTotalWin = +(bonusTotalWin + win).toFixed(2);
    updateDisplays();

    // Show which symbols won and on how many lines
    document.getElementById('linesWon').textContent =
      details.map(d => `${d.sym.name}: ${d.lines}× ${d.sym.mult}x`).join('  |  ');

    // Highlight winning symbols across all reels
    details.forEach(d => {
      strips.forEach(s => {
        s.querySelectorAll('.symbol').forEach(el => {
          if (el.dataset.id === d.sym.id) el.classList.add('winning-sym');
        });
      });
    });

    clearTimeout(winFlashTimer); // the previous win's hide-timer must not cut this flash short
    document.getElementById('winFlash').classList.add('active');
    winFlashTimer = setTimeout(() => document.getElementById('winFlash').classList.remove('active'), 1400);
    startCountUp(win, bet);
  } else {
    updateDisplays();
  }

  // ── Post-spin state ──
  spinning = false;
  sb.classList.remove('spinning');

  if (inBonus) {
    sb.textContent = freeSpins > 0 ? `FREE SPIN — ${freeSpins} LEFT` : 'SPIN';
    sb.disabled = true; // bonus auto-runs; player can only STOP individual reels

    const waitTime = win > 0 ? 1700 : 500;

    if (freeSpins > 0) {
      // Auto-fire next free spin after count-up finishes
      setTimeout(() => { skipCountUp(); doSpin(); }, waitTime);
    } else {
      // All free spins used — show summary
      setTimeout(async () => {
        skipCountUp();
        inBonus = false;
        updateFreeSpins();
        sb.disabled   = false;
        sb.textContent = 'SPIN';
        ['betMinus', 'betPlus', 'maxBetBtn', 'autoBtn'].forEach(id => document.getElementById(id).disabled = false);
        document.getElementById('bonusTotalDisplay').textContent = '₾' + bonusTotalWin.toFixed(2);
        showModal('bonusSummaryModal');
        await waitBtn('bonusSummaryClose');
        hideModal('bonusSummaryModal');
        bonusTotalWin = 0;
      }, waitTime);
    }
    return;
  }

  if (isScatterTrigger) {
    // Enter the bonus state immediately: this blocks manual spins, auto-spins
    // and bet changes during the gap before (and while) the intro modal shows.
    // Otherwise a Space press or the AUTO dropdown could start a paid spin, and
    // the bet could be raised between the trigger and the free spins.
    inBonus = true;
    stopAuto(); // a queued auto-run would otherwise stall stuck on "STOP (n)" after the bonus
    sb.textContent = 'SPIN';
    sb.disabled    = true; // re-enabled when the free spins actually start
    document.getElementById('autoBtn').disabled = true;
    // betMinus / betPlus / maxBetBtn stay disabled from the spin that just ended

    // Award 5× bet bonus + 10 free spins
    balance = +(balance + bet * 5).toFixed(2);
    updateDisplays();
    setTimeout(async () => {
      skipCountUp();
      freeSpins     = 10;
      bonusTotalWin = 0;
      showModal('bonusIntroModal');
      await waitBtn('bonusStartBtn');
      hideModal('bonusIntroModal');
      updateFreeSpins();
      sb.disabled   = false;
      sb.textContent = `FREE SPIN — ${freeSpins} LEFT`;
      doSpin();
    }, win > 0 ? 1700 : 400);
    return;
  }

  // Normal post-spin: re-enable controls
  sb.textContent = 'SPIN';
  sb.disabled    = false;
  ['betMinus', 'betPlus', 'maxBetBtn'].forEach(id => document.getElementById(id).disabled = false);

  // Auto-spin continuation
  if (autoCount > 0) {
    if (autoCount < 999999) autoCount--; // unlimited mode doesn't decrement
    updateAutoCounter();
    if (autoCount > 0) {
      autoTimer = setTimeout(() => { skipCountUp(); doSpin(); }, win > 0 ? 1700 : 700);
    } else {
      stopAuto();
    }
  }
}

/* ════════════════════════════════
   HELPER UI FUNCTIONS
   ════════════════════════════════ */

function stopAuto() {
  autoCount = 0;
  clearTimeout(autoTimer);
  document.getElementById('autoBtn').textContent = 'AUTO';
}

/** Flash a temporary message in the win-text area */
function showMsg(txt) {
  const el = document.getElementById('winText');
  el.textContent = txt;
  el.classList.add('visible');
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => el.classList.remove('visible'), 2000);
}

/** Sync all displayed values to current game state */
function updateDisplays() {
  const bet = BETS[betIdx];
  document.getElementById('betDisplay').textContent       = bet.toFixed(2);
  document.getElementById('totalBetDisplay').textContent  = bet.toFixed(2);
  document.getElementById('balanceDisplay').textContent   = balance.toFixed(2);
  document.getElementById('balanceDisplay2').textContent  = balance.toFixed(2);
}

/** Show/hide the FREE SPINS badge and update its counter */
function updateFreeSpins() {
  const badge = document.getElementById('freeSpinsBadge');
  if (freeSpins > 0) {
    badge.classList.add('active');
    document.getElementById('freeSpinsCount').textContent = freeSpins;
  } else {
    badge.classList.remove('active');
  }
}

/** Update the AUTO button label with remaining spin count */
function updateAutoCounter() {
  const label = autoCount >= 999999 ? 'STOP (∞)' : `STOP (${autoCount})`;
  document.getElementById('autoBtn').textContent = autoCount > 0 ? label : 'AUTO';
}

/* ════════════════════════════════
   CONTROL BINDINGS
   ════════════════════════════════ */

// Bet adjustment
document.getElementById('betMinus').onclick  = () => { if (betIdx > 0)               { betIdx--; updateDisplays(); } };
document.getElementById('betPlus').onclick   = () => { if (betIdx < BETS.length - 1) { betIdx++; updateDisplays(); } };
document.getElementById('maxBetBtn').onclick = () => { betIdx = BETS.length - 1; updateDisplays(); };

// SPIN / STOP button
document.getElementById('spinBtn').onclick = () => {
  if (spinning) {
    // Instant stop: signal delay() to resolve and kill reel loops
    stopNow = true;
    [0, 1, 2].forEach(i => { if (!reelDone[i] && stopFns[i]) { stopFns[i](); stopFns[i] = null; } });
    return;
  }
  if (!inBonus) doSpin();
};

// ── Space bar triggers SPIN / STOP (standard casino UX) ──
document.addEventListener('keydown', e => {
  if (e.code !== 'Space') return;
  e.preventDefault(); // prevent page scroll
  if (e.repeat) return; // a held-down key would rapid-fire spin/stop
  if (document.querySelector('.modal-overlay.open')) return; // don't spin behind a modal
  document.getElementById('spinBtn').click();
});

// ── Keep snapped reels aligned when the CSS symbol height changes (resize / rotation) ──
window.addEventListener('resize', () => {
  if (spinning || !hasResult) return;
  const y = -(6 * symH());
  strips.forEach(s => { s.style.transition = 'none'; s.style.transform = `translateY(${y}px)`; });
});

// ── AUTO dropdown ──
const _autoDropdown = document.getElementById('autoDropdown');
const _autoBtn      = document.getElementById('autoBtn');

function showAutoDropdown() {
  _autoDropdown.style.display = 'flex';
  setTimeout(() => document.addEventListener('click', closeDropdownOnOutside), 10);
}
function hideAutoDropdown() {
  _autoDropdown.style.display = 'none';
  document.removeEventListener('click', closeDropdownOnOutside);
}
function closeDropdownOnOutside(e) {
  if (!_autoDropdown.contains(e.target) && e.target !== _autoBtn) hideAutoDropdown();
}

_autoBtn.onclick = () => {
  if (inBonus) return;
  if (autoCount > 0) {
    // Stop auto
    autoCount = 0;
    clearTimeout(autoTimer);
    _autoBtn.textContent = 'AUTO';
    hideAutoDropdown();
  } else {
    showAutoDropdown();
  }
};

// Dropdown option selected
document.querySelectorAll('.auto-opt').forEach(opt => {
  opt.addEventListener('click', () => {
    if (inBonus) { hideAutoDropdown(); return; } // dropdown can linger open into a bonus trigger
    const val = parseInt(opt.dataset.val);
    hideAutoDropdown();
    autoCount = val;
    updateAutoCounter();
    if (!spinning) doSpin();
  });
});

/* ════════════════════════════════
   PAYTABLE BUILD
   ════════════════════════════════ */
const PT = [
  { img: IMG.tope,     name: 'Tope',              mult: '40× / line' },
  { img: IMG.tanjula,  name: 'Tanjula',            mult: '40× / line' },
  { img: IMG.mariamo,  name: 'Mariamo',            mult: '20× / line' },
  { img: IMG.feyki,    name: 'Feiqo',              mult: '20× / line' },
  { img: IMG.limuzini, name: 'Limuzini',           mult: '10× / line' },
  { img: IMG.sabagiro, name: 'Sabagiro',           mult: '10× / line' },
  { img: IMG.taiguli,  name: 'Taiguli',            mult: '5× / line'  },
  { img: IMG.piva,     name: '✦ Beer ✦',          mult: 'SCATTER R1' },
  { img: IMG.yava,     name: '✦ Coffee ✦',        mult: 'SCATTER R2' },
  { img: IMG.pivyava,  name: '✦ Beer+Coffee ✦',   mult: 'SCATTER R3' },
];
const ptGrid = document.getElementById('ptGrid');
PT.forEach(p => {
  const div      = document.createElement('div');
  div.className  = 'pt-row';
  div.innerHTML  = `<img src="${p.img}" alt="${p.name}">
    <div><div class="pt-name">${p.name}</div><div class="pt-mult">${p.mult}</div></div>`;
  ptGrid.appendChild(div);
});

// Paytable modal — uses addEventListener so the sound patch cannot overwrite it
document.getElementById('paytableBtn').addEventListener('click', () => showModal('paytableModal'));
document.getElementById('ptClose').addEventListener('click',     () => hideModal('paytableModal'));
document.getElementById('paytableModal').addEventListener('click', function (e) {
  if (e.target === this) hideModal('paytableModal');
});

/* ── Initial render ── */
updateDisplays();
