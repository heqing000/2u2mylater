// ===== Tham chiếu DOM & trạng thái chung =====
const modalEl = document.getElementById("christmas-card-modal");
const soundBtn = document.getElementById("sound-btn");
const musicPanel = document.getElementById("music-panel");
const hintEl = document.getElementById("orb-hint");
const letterBtn = document.getElementById("secret-letter-btn");
const pinPanel = document.getElementById("letter-pin");
const pinDots = document.getElementById("letter-pin-dots");
const pinStatus = document.getElementById("letter-pin-status");
const letterCard = document.getElementById("letter-card");
const letterWish = document.getElementById("letter-wish");
const closeLetterBtn = modalEl.querySelector(".card-close");
const HINT_ORB = "Chạm vào ánh sáng nhỏ dưới gốc cây ✧";
const HINT_STAR = "Chạm vào ngôi sao";
const ORB_HOVER_RADIUS = 34;
const ORB_TOUCH_RADIUS = 46;
const TREE_REVEAL_MS = 2400;
const STAR_REVEAL_MS = 460;
const TREE_SPIRAL_TURNS = 3.4;
const FINALE_MS = 8200;
const LETTER_REVEAL_DELAY_MS = 700;
const STAR_TAP_RADIUS = 54;
const PARTICLE_TEXT_FONT = '"Times New Roman", Times, serif';
const HAND_MESSAGE = "xxx xxx xx";
const HAND_TEXT_SIZE = 144;
const HAND_RETURN_MS = 4350;
const HAND_BURST_MS = 5540;
const PHOTO_COUNT = 10;
const SPHERE_GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SPHERE_SIZE_SCALE = 1.5;
const SPHERE_MAX_PITCH = 1.25;
let litAt = 0;

const FOR_NAME = (new URLSearchParams(location.search).get("to") || "T").slice(
  0,
  14,
);
let letterShown = false,
  letterRevealAt = null,
  sfxMuted = false;

// ?to=Tên để đổi tên người nhận mà không cần sửa code
(function () {
  const to = new URLSearchParams(location.search).get("to");
  if (to)
    document
      .querySelectorAll(".to-name")
      .forEach((el) => (el.textContent = to.slice(0, 40)));
})();

// ===== Âm thanh tổng hợp (không cần file): gió, chuông, lật trang =====
let sfx = null,
  sfxMaster = null,
  sfxNoise = null;
const BELL_NOTES = [523.25, 659.25, 783.99, 1046.5];
function setupSfx() {
  if (sfx) {
    if (sfx.state === "suspended" && !sfxMuted) sfx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    sfx = new AC();
    sfxMaster = sfx.createGain();
    sfxMaster.gain.value = sfxMuted ? 0 : 1;
    sfxMaster.connect(sfx.destination);
    if (sfx.state === "suspended") sfx.resume().catch(() => {});
    const len = sfx.sampleRate * 2;
    sfxNoise = sfx.createBuffer(1, len, sfx.sampleRate);
    const d = sfxNoise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = sfx.createBufferSource(),
      lp = sfx.createBiquadFilter(),
      g = sfx.createGain();
    const lfo = sfx.createOscillator(),
      lg = sfx.createGain();
    n.buffer = sfxNoise;
    n.loop = true;
    lp.type = "lowpass";
    lp.frequency.value = 380;
    g.gain.value = 0.025;
    lfo.frequency.value = 0.12;
    lg.gain.value = 0.015;
    lfo.connect(lg);
    lg.connect(g.gain);
    lfo.start();
    n.connect(lp);
    lp.connect(g);
    g.connect(sfxMaster);
    n.start();
  } catch (e) {
    sfx = null;
  }
}
function bell(freq, vol = 0.18, dur = 3) {
  if (!sfx) return;
  const t = sfx.currentTime;
  [
    [1, 1],
    [2.76, 0.35],
    [5.4, 0.12],
  ].forEach(([m, a]) => {
    const o = sfx.createOscillator(),
      g = sfx.createGain();
    o.frequency.value = freq * m;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * a, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur / Math.pow(m, 0.4));
    o.connect(g);
    g.connect(sfxMaster);
    o.start(t);
    o.stop(t + dur + 0.1);
  });
}
function finaleChord() {
  BELL_NOTES.forEach((f, i) =>
    setTimeout(() => bell(f / 2, 0.14, 5), 120 + i * 180),
  );
}
function pageTurn() {
  if (!sfx) return;
  const t = sfx.currentTime,
    s = sfx.createBufferSource(),
    f = sfx.createBiquadFilter(),
    g = sfx.createGain();
  s.buffer = sfxNoise;
  f.type = "bandpass";
  f.frequency.value = 2600;
  f.Q.value = 0.7;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.12, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  s.connect(f);
  f.connect(g);
  g.connect(sfxMaster);
  s.start(t, Math.random());
  s.stop(t + 0.25);
}
document.addEventListener("visibilitychange", () => {
  if (!sfx) return;
  if (document.hidden) sfx.suspend().catch(() => {});
  else if (!sfxMuted) sfx.resume().catch(() => {});
});
document.addEventListener("pointerdown", setupSfx, { capture: true, once: true });
document.addEventListener("click", setupSfx, { capture: true, once: true });

soundBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const playing = musicPanel.hidden;
  if (playing) {
    const player = document.createElement("iframe");
    player.title = "Feliz Navidad – José Feliciano";
    player.src = "https://www.youtube-nocookie.com/embed/N8NcQzMQN_U?autoplay=1&playsinline=1&start=25&end=51&rel=0";
    player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    player.referrerPolicy = "strict-origin-when-cross-origin";
    player.allowFullscreen = true;
    musicPanel.replaceChildren(player);
  } else {
    musicPanel.replaceChildren();
  }
  musicPanel.hidden = !playing;
  soundBtn.setAttribute("aria-expanded", String(playing));
  soundBtn.setAttribute("aria-label", playing ? "Tắt Feliz Navidad" : "Bật Feliz Navidad");
  sfxMuted = playing;
  if (!sfxMuted) setupSfx();
  if (sfxMaster) sfxMaster.gain.value = sfxMuted ? 0 : 1;
});

const letterCipher = {
  "salt": "iaBG1lxW0QPmSjpClCanYg==",
  "iterations": 600000,
  "entries": [
    [
      "c27QfIUWLwKm+Qi2",
      "g7M64EAU7opCxd8d/bNIqTPwvC7+LvWgIQMdxTT/7cK6KmoKyt/dDnLG80otEt7YXVO/6qux2wR5C8H7C0wOVLtPu02gir4Evg=="
    ],
    [
      "r/ZpOBtT+US4iq0W",
      "oemTNL3rkcW7zkE27JOYEvXIlC85a/7EGNKk2UovouZXLype9Q=="
    ],
    [
      "FHguQ1wtzWrXA/f3",
      "JhfzCgq41NC8fLmoln0O6L4oFRhASsik7Shy19W1GiYraZAxvLWyBcbud3NhXjB/DlCGJEW03XDo15HALJBMjqLNwA=="
    ],
    [
      "hql2FGDfXHk2uYvs",
      "jcNbZYpHrDjBkyUkvBc2mf6fAhABPmwxH3L7PI5zZmVbYgOkBi8MdS8xDQOnElmQ"
    ],
    [
      "jHKSwJlO6/hI/en/",
      "Dp73DWfZoXZ3CkuNTMU43GkeYV+QEETXeA01N6ypZdA/X4p6yQEpx0od7wdwPG1qRoDijrrU"
    ],
    [
      "/TfO4PWUc4kE0+8V",
      "uwLHmavNtXP1RXZU2Gyd+b66gDatRe4kJcRnQP/4M9fX/8kT0Z5AGK1rXCfjuoy4VpG1oMorUCGa0Q5nzAwX3dHDy1DhJ9rtZh1uIjFmNNIdaxlBKouGsgDM/d2/Kor8IVOf05IXwrFbEzkNXkQuVAObHM401b9bQGHHF+ksVfLCQSCkhUIw71s="
    ]
  ]
};

function decodeLetterBytes(base64) {
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

async function decryptLetterWish(pin) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Web Crypto is unavailable");
  const pinMaterial = await subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle.deriveKey({
    name: "PBKDF2",
    salt: decodeLetterBytes(letterCipher.salt),
    iterations: letterCipher.iterations,
    hash: "SHA-256",
  }, pinMaterial, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);

  for (const [iv, ciphertext] of letterCipher.entries) {
    let message;
    try {
      message = await subtle.decrypt({
        name: "AES-GCM",
        iv: decodeLetterBytes(iv),
      }, key, decodeLetterBytes(ciphertext));
    } catch (error) {
      if (error.name !== "OperationError") throw error;
      continue;
    }
    return JSON.parse(new TextDecoder().decode(message));
  }
  return null;
}

let letterPin = "";
let pageReplayTimer;
let pinAttempt = null;

function updateLetterPin(value, invalid = false) {
  letterPin = value;
  Array.from(pinDots.children).forEach((dot, index) => {
    dot.classList.toggle("filled", index < value.length);
  });
  pinDots.setAttribute("aria-label", `Đã nhập ${value.length} trên 4 chữ số`);
  pinDots.classList.toggle("invalid", invalid);
  pinStatus.textContent = invalid ? "Mã PIN chưa đúng. Thử lại nhé." : "";
}

async function enterLetterDigit(digit) {
  if (pinAttempt) return;
  const value = letterPin + digit;
  updateLetterPin(value);
  if (value.length < 4) return;

  const attempt = {};
  pinAttempt = attempt;
  pinStatus.textContent = "Đang mở phong thư…";
  let wish;
  try {
    wish = await decryptLetterWish(value);
  } catch {
    if (pinAttempt !== attempt) return;
    pinAttempt = null;
    updateLetterPin("");
    pinStatus.textContent = "Hãy mở trang qua HTTPS để dùng mã PIN.";
    return;
  }
  if (pinAttempt !== attempt) return;
  pinAttempt = null;
  if (!wish) {
    updateLetterPin("", true);
    return;
  }

  updateLetterPin("");
  const [memory, greeting] = wish;
  letterWish.replaceChildren(memory, document.createElement("br"), document.createElement("br"), greeting);
  prepareBookText(letterWish.closest(".book-page"));
  pinPanel.hidden = true;
  letterCard.hidden = false;
  modalEl.setAttribute("aria-label", "Thiệp Giáng sinh");
  closeLetterBtn.setAttribute("aria-label", "Đóng thiệp");
  bookIdx = 0;
  leftIdx = -1;
  bookGo(0);
  closeLetterBtn.focus();
  // Lay out the closed cover before starting its opening transition.
  void letterCard.offsetWidth;
  toggleCardOpen();
}

letterBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  updateLetterPin("");
  letterCard.hidden = true;
  pinPanel.hidden = false;
  document.getElementById("real-3d-card").classList.remove("is-open");
  letterBtn.classList.add("is-hidden");
  letterBtn.setAttribute("aria-expanded", "true");
  modalEl.setAttribute("aria-label", "Mở khóa phong thư");
  closeLetterBtn.setAttribute("aria-label", "Đóng phong thư");
  modalEl.inert = false;
  modalEl.classList.add("open");
  closeLetterBtn.focus();
});
pinPanel.addEventListener("click", (e) => {
  const key = e.target.closest(".pin-keypad button");
  if (!key || pinAttempt) return;
  if (key.hasAttribute("data-pin-delete")) updateLetterPin(letterPin.slice(0, -1));
  else enterLetterDigit(key.dataset.digit);
});
window.addEventListener("keydown", (e) => {
  if (!modalEl.classList.contains("open")) return;
  if (e.key === "Escape") {
    e.preventDefault();
    closeCard();
    return;
  }
  if (e.key === "Tab") {
    const buttons = Array.from(modalEl.querySelectorAll("button:not(:disabled)"))
      .filter((button) => !button.closest("[hidden]"));
    const boundary = e.shiftKey ? buttons[0] : buttons.at(-1);
    if (document.activeElement === boundary) {
      (e.shiftKey ? buttons.at(-1) : buttons[0]).focus();
      e.preventDefault();
    }
    return;
  }
  if (pinPanel.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[0-9]$/.test(e.key)) {
    e.preventDefault();
    if (!e.repeat) enterLetterDigit(e.key);
  } else if (e.key === "Backspace") {
    e.preventDefault();
    if (!pinAttempt) updateLetterPin(letterPin.slice(0, -1));
  }
});
modalEl.addEventListener("click", (e) => {
  if (e.target === modalEl) closeCard();
});
function closeCard() {
  pinAttempt = null;
  clearTimeout(pageReplayTimer);
  modalEl.inert = true;
  modalEl.classList.remove("open");
  letterBtn.setAttribute("aria-expanded", "false");
  letterBtn.classList.remove("is-hidden");
  letterBtn.focus();
}

function toggleCardOpen(e) {
  e?.stopPropagation();
  const card = document.getElementById("real-3d-card");
  card.classList.toggle("is-open");
  pageTurn();
  clearTimeout(pageReplayTimer);
  if (card.classList.contains("is-open")) pageReplayTimer = setTimeout(replayPage, 500);
}
function replayPage() {
  const pg = document.querySelectorAll(".book-page")[bookIdx];
  if (!pg) return;
  pg.classList.remove("active");
  void pg.offsetWidth;
  pg.classList.add("active");
}

// ===== Thư dạng sách: lật từng trang =====
let bookIdx = 0,
  leftIdx = -1;
// Trang đã lật hiện sang trái; trang 1 thì trái vẫn là mặt trong bìa
function renderLeft() {
  if (leftIdx === bookIdx) return;
  leftIdx = bookIdx;
  const L = document.getElementById("left-book"),
    box = document.getElementById("left-page");
  const cover = document.querySelector(".card-front-inside .inside-content");
  const show = bookIdx > 0;
  L.classList.toggle("show", show);
  cover.style.opacity = show ? "0" : "1";
  if (!show) return;
  box.innerHTML =
    document.querySelectorAll(".book-page")[bookIdx - 1].innerHTML;
  box.classList.remove("flip-in");
  void box.offsetWidth;
  box.classList.add("flip-in");
}
function bookGo(d, e) {
  if (e) e.stopPropagation();
  const pages = document.querySelectorAll(".book-page");
  const prevIdx = bookIdx;
  bookIdx = Math.max(0, Math.min(pages.length - 1, bookIdx + d));
  if (prevIdx !== bookIdx) pageTurn();
  pages.forEach((p, i) => {
    p.classList.toggle("active", i === bookIdx);
    p.classList.toggle("past", i < bookIdx);
    if (i === bookIdx) p.scrollTop = 0;
  });
  renderLeft();
  document.getElementById("book-count").textContent =
    `${bookIdx + 1} / ${pages.length}`;
  document.getElementById("book-prev").disabled = bookIdx === 0;
  document.getElementById("book-next").disabled = bookIdx === pages.length - 1;
}
window.addEventListener("keydown", (e) => {
  if (!modalEl.classList.contains("open") || letterCard.hidden) return;
  if (e.key === "ArrowRight") bookGo(1);
  if (e.key === "ArrowLeft") bookGo(-1);
});
(function () {
  let x0 = null;
  const el = document.getElementById("book-pages");
  el.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), {
    passive: true,
  });
  el.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 45) bookGo(dx < 0 ? 1 : -1);
    x0 = null;
  });
})();
document.querySelectorAll(".book-page").forEach((p, i) => {
  const n = document.createElement("div");
  n.className = "pg-no";
  n.textContent = "— " + (i + 1) + " —";
  p.appendChild(n);
});
bookGo(0);

// Tách chữ từng từ để hiện dần; câu nhấn mạnh hiện chậm hơn.
function prepareBookText(page) {
  let t = 450;
  const wrap = (node, isEm) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part))
            return frag.appendChild(document.createTextNode(" "));
          const sp = document.createElement("span");
          sp.className = "w" + (isEm ? " w-em" : "");
          sp.textContent = part;
          sp.style.animationDelay = t + "ms";
          t += isEm ? 240 : 55;
          frag.appendChild(sp);
        });
        n.replaceWith(frag);
      } else if (n.nodeName === "EM") {
        t += 500;
        wrap(n, true);
      } else if (n.nodeType === 1 && n.nodeName !== "BR") wrap(n, isEm);
    });
  };
  page.querySelectorAll(".card-message").forEach((m) => wrap(m, false));
  page.style.setProperty("--sig", t + 600 + "ms");
}
document.querySelectorAll(".book-page").forEach(prepareBookText);

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d", { alpha: false });
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const compactScene = matchMedia("(pointer: coarse), (max-width: 700px)");
const COMPACT_FRAME_MS = 1000 / 30;

let width,
  height,
  cx,
  cy,
  dpr = 1;
let focalLength = 1100,
  treeHeight,
  treeRadius;
let treeRotationY = 0,
  starRotation = 0,
  breathingScale = 1;

let treeParticles = [],
  treeDrawOrder = [],
  treeSpiralSparks = [],
  photoSphere = {
    progress: 0,
    target: 0,
    rotationX: -0.08,
    rotationY: 0,
    velocityX: 0,
    velocityY: 0,
    handAim: null,
    targetRotationX: -0.08,
    targetRotationY: 0,
    focusIndex: -1,
    displayIndex: -1,
    lastFocusIndex: -1,
    focusUntil: 0,
    focusHeld: false,
    focusProgress: 0,
    dragId: null,
    lastPointerX: 0,
    lastPointerY: 0,
    lastPointerAt: 0,
    lastDragAt: 0,
  },
  photoSequence = [],
  photoSequenceIndex = 0,
  bgStars = [],
  shootingStars = [];
let finaleStartedAt = null;
let starPulseAt = null;
let mouse = { x: -1000, y: -1000, active: false };
let targetPanX = 0,
  targetPanY = 0,
  panX = 0,
  panY = 0;
let isTreeLit = false,
  globalTreeGlow = 0.01;

let snow = [],
  nameMorph = 0,
  mA = 0,
  mB = 0,
  nameTargets = null,
  frameN = 0;
let handBurst = null;
const TREE_TIERS = 7;
const pineStops = [
  [0, [175, 239, 159]],
  [0.22, [105, 217, 114]],
  [0.52, [57, 186, 110]],
  [0.78, [38, 134, 89]],
  [1, [25, 96, 64]],
];
// Các mốc màu của cây trong bản đầu, từ ngọn xuống gốc.
const originalTreeStops = [
  [0, [255, 215, 50]],
  [0.2, [255, 90, 120]],
  [0.45, [220, 20, 60]],
  [0.75, [150, 0, 30]],
  [1, [80, 0, 20]],
];

function treeColorAtLevel(stops, level) {
  for (let i = 1; i < stops.length; i++) {
    const [end, color] = stops[i];
    if (level > end) continue;
    const [start, previous] = stops[i - 1];
    const mix = (level - start) / (end - start);
    return color.map((channel, index) => Math.round(previous[index] + (channel - previous[index]) * mix));
  }
  return stops[stops.length - 1][1];
}

const pineColorBands = Array.from({ length: 33 }, (_, index) => treeColorAtLevel(pineStops, index / 32));
const warmColorBands = Array.from({ length: 33 }, (_, index) => treeColorAtLevel(originalTreeStops, index / 32));
const treeAccentColors = [[118, 175, 246], [164, 139, 237], [138, 201, 240], [247, 239, 219]];

const glowCache = new Map();
function getGlowSprite(r, g, b) {
  const q = (v) => Math.max(0, Math.min(255, Math.round(v / 32) * 32));
  const key = q(r) + "," + q(g) + "," + q(b);
  let c = glowCache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 48;
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, `rgba(${key},0.55)`);
    gr.addColorStop(0.4, `rgba(${key},0.18)`);
    gr.addColorStop(1, `rgba(${key},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 48, 48);
    glowCache.set(key, c);
  }
  return c;
}
const LOVE_SPRITE = getGlowSprite(255, 176, 84);
const treeRevealGlow = getGlowSprite(100, 217, 152);
const treeBackdropGlow = getGlowSprite(32, 105, 97);
const treeFloorGlow = getGlowSprite(51, 142, 119);
const treeStarGlow = getGlowSprite(255, 203, 102);

function paintNebulaClouds(sky, width, height) {
  const dust = document.createElement("canvas");
  dust.width = 384;
  dust.height = 224;
  const ink = dust.getContext("2d");
  const image = ink.createImageData(dust.width, dust.height);
  let seed = 73129;
  const layers = [7, 15, 31, 63].map((size) => ({
    size,
    values: Float32Array.from({ length: size * size }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }),
  }));
  function sample({ size, values }, u, v) {
    const x = u * (size - 1), y = v * (size - 1);
    const col = Math.floor(x), row = Math.floor(y);
    const a = x - col, b = y - row;
    const h = a * a * (3 - 2 * a), k = b * b * (3 - 2 * b);
    const i = row * size + col;
    const top = values[i] + (values[i + 1] - values[i]) * h;
    const bottom = values[i + size] + (values[i + size + 1] - values[i + size]) * h;
    return top + (bottom - top) * k;
  }
  for (let y = 0; y < dust.height; y++) {
    const v = y / dust.height;
    for (let x = 0; x < dust.width; x++) {
      const u = x / dust.width;
      const rose = Math.exp(-(((u - 0.19) / 0.20) ** 2 + ((v - 0.58 + (u - 0.19) * 0.42) / 0.15) ** 2));
      const indigo = Math.exp(-(((u - 0.79) / 0.19) ** 2 + ((v - 0.28 - (u - 0.79) * 0.45) / 0.13) ** 2));
      const coverage = rose * 0.31 + indigo * 0.28;
      if (coverage < 0.007) continue;

      const broad = sample(layers[0], u, v);
      const folds = sample(layers[1], u, v);
      const texture = sample(layers[2], u, v);
      const grain = sample(layers[3], u, v);
      const noise = broad * 0.51 + folds * 0.29 + texture * 0.14 + grain * 0.06;
      const density = Math.max(0, noise * 1.85 - 0.52) ** 1.4;
      const tint = rose / (rose + indigo);
      const pixel = (y * dust.width + x) * 4;
      image.data[pixel] = 83 + tint * 96 + texture * 25;
      image.data[pixel + 1] = 88 + folds * 22;
      image.data[pixel + 2] = 207 + texture * 35 - tint * 48;
      image.data[pixel + 3] = 255 * Math.min(0.30, coverage * density);
    }
  }
  ink.putImageData(image, 0, 0);
  sky.drawImage(dust, 0, 0, width, height);
}

function paintConstellations(sky, width, height) {
  const groups = [
    {
      points: [[0.15, 0.19], [0.215, 0.143], [0.285, 0.160], [0.328, 0.119], [0.375, 0.147]],
      links: [[0, 1], [1, 2], [2, 3], [3, 4]],
    },
    {
      points: [[0.68, 0.29], [0.748, 0.228], [0.820, 0.248], [0.884, 0.192], [0.867, 0.316]],
      links: [[0, 1], [1, 2], [2, 3], [2, 4]],
    },
    {
      points: [[0.779, 0.686], [0.830, 0.649], [0.897, 0.676], [0.906, 0.730], [0.851, 0.765]],
      links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]],
    },
  ];
  const glow = getGlowSprite(163, 201, 255);
  sky.lineWidth = 1;
  sky.lineCap = "round";
  for (const { points, links } of groups) {
    const stars = points.map(([u, v]) => [u * width, v * height]);
    sky.strokeStyle = "rgba(218,228,249,0.43)";
    sky.beginPath();
    for (const [from, to] of links) {
      sky.moveTo(...stars[from]);
      sky.lineTo(...stars[to]);
    }
    sky.stroke();
    stars.forEach(([x, y], index) => {
      const anchor = index === 1 || index === 3;
      const halo = anchor ? 10 : 6;
      sky.drawImage(glow, x - halo, y - halo, halo * 2, halo * 2);
      sky.fillStyle = anchor ? "#fff2cf" : "rgba(229,241,255,0.85)";
      sky.beginPath();
      sky.arc(x, y, anchor ? 1.85 : 1.25, 0, Math.PI * 2);
      sky.fill();
    });
  }
}

function bakeSky() {
  const tile = document.createElement("canvas");
  tile.width = 960;
  tile.height = 560;
  const ink = tile.getContext("2d");
  const { width: w, height: h } = tile;
  ink.globalCompositeOperation = "lighter";
  const ribbons = [
    { tint: "83,229,197", height: 0.12, phase: 0.25, alpha: 0.23 },
    { tint: "75,139,255", height: 0.19, phase: 1.7, alpha: 0.27 },
    { tint: "188,106,255", height: 0.25, phase: 3.1, alpha: 0.25 },
  ];
  for (const { tint, height, phase, alpha } of ribbons) {
    const y = h * height;
    const gradient = ink.createLinearGradient(0, y - h * 0.09, 0, y + h * 0.30);
    gradient.addColorStop(0, `rgba(${tint},0)`);
    gradient.addColorStop(0.25, `rgba(${tint},${alpha * 0.28})`);
    gradient.addColorStop(0.53, `rgba(${tint},${alpha})`);
    gradient.addColorStop(1, `rgba(${tint},0)`);
    const crest = (x) => y + h * (
      0.062 * Math.sin(x * 0.0045 + phase) + 0.023 * Math.sin(x * 0.012 - phase)
    );
    ink.beginPath();
    ink.moveTo(0, crest(0));
    for (let x = 12; x <= w; x += 12) ink.lineTo(x, crest(x));
    for (let x = w; x >= 0; x -= 12) {
      ink.lineTo(x, crest(x) + h * (0.23 + 0.07 * Math.sin(x * 0.006 + phase)));
    }
    ink.closePath();
    ink.fillStyle = gradient;
    ink.fill();
  }
  const cloud = document.createElement("canvas");
  cloud.width = w;
  cloud.height = h;
  const soft = cloud.getContext("2d");
  paintNebulaClouds(soft, w, h);
  soft.filter = "blur(17px)";
  soft.drawImage(tile, 0, 0);
  soft.filter = "none";
  paintConstellations(soft, w, h);
  return cloud;
}

const skyBackground = bakeSky();

const particleLightCache = new Map();
function particleLightSprite(color, coreMix) {
  const tint = color.join(",");
  const key = `${tint}:${coreMix}`;
  if (!particleLightCache.has(key)) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 48;
    const ink = tile.getContext("2d");
    const core = color.map((value) => Math.round(value + (255 - value) * coreMix)).join(",");
    const light = ink.createRadialGradient(24, 24, 0, 24, 24, 24);
    light.addColorStop(0, `rgba(${core},1)`);
    light.addColorStop(0.14, `rgba(${core},0.98)`);
    light.addColorStop(0.31, `rgba(${tint},0.88)`);
    light.addColorStop(0.47, `rgba(${tint},0.35)`);
    light.addColorStop(0.72, `rgba(${tint},0.09)`);
    light.addColorStop(1, `rgba(${tint},0)`);
    ink.fillStyle = light;
    ink.fillRect(0, 0, 48, 48);
    particleLightCache.set(key, tile);
  }
  return particleLightCache.get(key);
}

const textLightColors = [[255, 113, 153], [255, 216, 56]];
const textLightSprites = textLightColors.map((color) => particleLightSprite(color, 0.48));

function pineRadius(level) {
  const tier = Math.min(TREE_TIERS - 1, Math.floor(level * TREE_TIERS));
  const skirt = level * TREE_TIERS - tier;
  return treeRadius * Math.pow(level, 0.9) * (0.74 + 0.26 * Math.pow(skirt, 0.68));
}

function ornamentSprite(color) {
  const tile = document.createElement("canvas");
  tile.width = 72;
  tile.height = 76;
  const g = tile.getContext("2d");
  const [r, green, b] = color;
  const glass = g.createRadialGradient(26, 26, 2, 39, 44, 31);
  glass.addColorStop(0, "#fff3db");
  glass.addColorStop(0.24, `rgb(${r},${green},${b})`);
  glass.addColorStop(0.69, `rgb(${r * 0.69},${green * 0.63},${b * 0.67})`);
  glass.addColorStop(1, `rgb(${r * 0.27},${green * 0.28},${b * 0.37})`);
  g.fillStyle = glass;
  g.beginPath();
  g.arc(36, 41, 26, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(255,223,177,0.65)";
  g.lineWidth = 1.8;
  g.beginPath();
  g.arc(36, 41, 25, 0.09, 1.47);
  g.stroke();
  g.fillStyle = "rgba(255,250,226,0.85)";
  g.beginPath();
  g.ellipse(25, 26, 5.7, 3.2, -0.65, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#d8ad6f";
  g.fillRect(30, 9, 12, 8);
  g.strokeStyle = "#ffe6b0";
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(36, 8, 3.8, Math.PI, Math.PI * 2);
  g.stroke();
  return tile;
}

const treeOrnaments = Array.from({ length: 13 }, (_, index) => (
  ornamentSprite(treeColorAtLevel(originalTreeStops, index / 12))
));
const accentOrnaments = treeAccentColors.map(ornamentSprite);
const SPHERE_CARD_WIDTH = 150;
const SPHERE_CARD_HEIGHT = 104;
const PHOTO_ATLAS_COLUMNS = 5;
const PHOTO_ATLAS_WIDTH = 160;
const PHOTO_ATLAS_HEIGHT = 90;
const compactPhotoAtlas = compactScene.matches ? new Image() : null;
let compactFocusedPhoto = null;

function photoAtlasRect(index) {
  return [
    index % PHOTO_ATLAS_COLUMNS * PHOTO_ATLAS_WIDTH,
    Math.floor(index / PHOTO_ATLAS_COLUMNS) * PHOTO_ATLAS_HEIGHT,
    PHOTO_ATLAS_WIDTH,
    PHOTO_ATLAS_HEIGHT,
  ];
}

function bakeSphereCard(image, left = 0, top = 0, width = image.naturalWidth, height = image.naturalHeight) {
  const tile = document.createElement("canvas");
  tile.width = SPHERE_CARD_WIDTH + 24;
  tile.height = SPHERE_CARD_HEIGHT + 24;
  const ink = tile.getContext("2d");
  ink.shadowColor = "rgba(2,7,12,0.62)";
  ink.shadowBlur = 8;
  ink.shadowOffsetY = 3;
  ink.fillStyle = "#f7e7cb";
  ink.beginPath();
  ink.roundRect(12, 12, SPHERE_CARD_WIDTH, SPHERE_CARD_HEIGHT, 5);
  ink.fill();
  ink.shadowColor = "transparent";
  ink.shadowBlur = 0;
  ink.drawImage(image, left, top, width, height, 17, 17, SPHERE_CARD_WIDTH - 10, SPHERE_CARD_HEIGHT - 10);
  ink.strokeStyle = "#e4c487";
  ink.lineWidth = 1;
  ink.strokeRect(15.5, 15.5, SPHERE_CARD_WIDTH - 7, SPHERE_CARD_HEIGHT - 7);
  return tile;
}

function loadPhotoCard(card) {
  const image = new Image();
  card.image = image;
  image.addEventListener("load", () => { card.sphereTile = bakeSphereCard(image); }, { once: true });
  image.decoding = "async";
  image.src = card.imageUrl;
}

const photoCards = Array.from({ length: PHOTO_COUNT }, (_, index) => {
  const y = 1 - 2 * (index + 0.5) / PHOTO_COUNT;
  const ring = Math.sqrt(1 - y * y);
  const angle = index * SPHERE_GOLDEN_ANGLE + 0.62;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const card = {
    index,
    image: null,
    imageUrl: `assets/memory-${String(index + 1).padStart(2, "0")}.jpg`,
    sphereTile: null,
    treeLevel: 0.14 + (index + 0.5) / PHOTO_COUNT * 0.72,
    treeAngle: index * SPHERE_GOLDEN_ANGLE,
    normal: {
      x: cos * ring,
      y,
      z: sin * ring,
    },
    right: { x: -sin, y: 0, z: cos },
    up: { x: y * cos, y: -ring, z: y * sin },
  };
  if (!compactPhotoAtlas) loadPhotoCard(card);
  return card;
});
if (compactPhotoAtlas) {
  compactPhotoAtlas.decoding = "async";
  compactPhotoAtlas.addEventListener("load", () => {
    for (const card of photoCards) {
      card.sphereTile = bakeSphereCard(compactPhotoAtlas, ...photoAtlasRect(card.index));
    }
  }, { once: true });
  compactPhotoAtlas.addEventListener("error", () => {
    photoCards.forEach(loadPhotoCard);
  }, { once: true });
  compactPhotoAtlas.src = "assets/memory-atlas.jpg";
}

// Nét chữ và tọa độ đích của hạt lấy từ cùng một canvas.
function makeParticleText(lines, colors, fontSize, maxWidth, maxHeight) {
  const tile = document.createElement("canvas");
  tile.width = 900;
  tile.height = lines.length === 1 ? 220 : 420;
  const ink = tile.getContext("2d", { willReadFrequently: true });
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.font = `bold ${fontSize}px ${PARTICLE_TEXT_FONT}`;
  const widest = Math.max(1, ...lines.map((line) => ink.measureText(line).width));
  const size = fontSize * Math.min(1, tile.width * 0.92 / widest);
  ink.font = `bold ${size}px ${PARTICLE_TEXT_FONT}`;
  lines.forEach((line, index) => {
    ink.fillStyle = colors[index];
    const offset = (index - (lines.length - 1) / 2) * size * 1.08;
    ink.fillText(line, tile.width / 2, tile.height / 2 + offset);
  });

  const pixels = ink.getImageData(0, 0, tile.width, tile.height).data;
  const points = [];
  let minX = tile.width, minY = tile.height, maxX = 0, maxY = 0;
  for (let y = 0; y < tile.height; y += 2) {
    for (let x = 0; x < tile.width; x += 2) {
      if (pixels[(y * tile.width + x) * 4 + 3] < 145) continue;
      points.push([x, y, Number(lines.length > 1 && y >= tile.height / 2)]);
      minX = Math.min(x, minX);
      minY = Math.min(y, minY);
      maxX = Math.max(x, maxX);
      maxY = Math.max(y, maxY);
    }
  }
  if (!points.length) return null;
  const left = Math.max(0, minX - 3);
  const top = Math.max(0, minY - 3);
  const cropWidth = Math.min(tile.width, maxX + 4) - left;
  const cropHeight = Math.min(tile.height, maxY + 4) - top;
  return {
    tile, points, left, top, cropWidth, cropHeight,
    scale: Math.min(maxWidth / cropWidth, maxHeight / cropHeight),
  };
}

function sampleParticleText(layout, index, count) {
  const slot = (index + 0.2 + Math.random() * 0.6) / count;
  const [x, y, line] = layout.points[Math.floor(slot * layout.points.length)];
  return {
    x: (x - layout.left - layout.cropWidth / 2) * layout.scale,
    y: (y - layout.top - layout.cropHeight / 2) * layout.scale,
    line,
  };
}

function drawParticleText(layout, x, y, alpha, factor = 1) {
  if (!layout || alpha < 0.01) return;
  const { tile, left, top, cropWidth, cropHeight, scale } = layout;
  const w = cropWidth * scale * factor;
  const h = cropHeight * scale * factor;
  ctx.globalAlpha = alpha;
  ctx.drawImage(tile, left, top, cropWidth, cropHeight, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

function buildNameTargets() {
  const build = (lines, key) => {
    const layout = makeParticleText(lines, ["#ffd0de", "#ffe68c"], 150,
      Math.min(width * 0.86, 675), treeHeight * 0.52);
    if (layout) {
      treeParticles.forEach((p, index) => {
        const target = sampleParticleText(layout, index, treeParticles.length);
        p["tx" + key] = target.x;
        p["ty" + key] = target.y - treeHeight * 0.035;
        p["tsp" + key] = textLightSprites[target.line];
      });
    }
    return layout;
  };
  nameTargets = {
    a: build(["For", FOR_NAME], "a"),
    b: build(["Merry", "Christmas"], "b"),
  };
}

// Hai lớp đồi phía sau cây.
function drawWinterHills(ctx, baseY, glow) {
  const a = Math.min(1, glow * 1.1);
  if (a < 0.03) return;
  ctx.save();
  ctx.globalAlpha = a;
  const gy = baseY + 4;
  const hill = (y0, amp, col, ph) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 24; x += 24)
      ctx.lineTo(
        x,
        y0 -
          Math.sin(x * 0.006 + ph) * amp -
          Math.sin(x * 0.017 + ph * 2) * amp * 0.35,
      );
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  };
  hill(gy - 4, 20, "rgba(18,22,48,0.9)", 1.2);
  hill(gy + 16, 12, "rgba(9,11,26,0.97)", 3.1);
  ctx.restore();
}

function drawSnow(ts) {
  if (!snow.length) return;
  ctx.save();
  ctx.globalAlpha = 0.3 + 0.45 * Math.min(1, globalTreeGlow);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  snow.forEach((f) => {
    f.y += f.vy * ts;
    f.x += Math.sin(f.ph + f.y * 0.012) * f.dr * ts;
    if (f.y > height + 4) {
      f.y = -4;
      f.x = Math.random() * width;
    }
    if (f.x < -6) f.x = width + 6;
    else if (f.x > width + 6) f.x = -6;
    const x = f.x - panX * 0.3,
      y = f.y - panY * 0.3;
    ctx.moveTo(x + f.r, y);
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
  });
  ctx.fill();
  ctx.restore();
}

function sceneCenterY() {
  const center = cy - panY;
  if (!compactScene.matches || musicPanel.hidden) return center;
  // Leave the player above the tree as far as the viewport allows.
  const lowerLimit = height - treeHeight / 2 - 62;
  return Math.max(center, Math.min(lowerLimit, 273 + treeHeight / 2));
}

function tryLightTree(x, y, radius) {
  if (isTreeLit || modalEl.classList.contains("open")) return;
  const projCx = cx - panX;
  const baseY = sceneCenterY() + treeHeight / 2;
  const orbY = baseY - 30;
  if (Math.hypot(x - projCx, y - orbY) < radius) {
    lightTree();
  }
}

function lightTree() {
  if (isTreeLit) return;
  isTreeLit = true;
  litAt = performance.now();
  bell(261.63, 0.16, 4);
}

function treeLighting(now) {
  const age = isTreeLit ? Math.max(0, now - litAt) : 0;
  const progress = Math.min(1, age / TREE_REVEAL_MS);
  return {
    progress,
    rise: treeSpiralTravel(progress),
    star: Math.max(0, Math.min(1, (age - TREE_REVEAL_MS) / STAR_REVEAL_MS)),
  };
}

function canStartHandBurst(now) {
  return photoSphere.target === 1 && photoSphere.progress >= 0.9 &&
    treeLighting(now).star === 1 &&
    (!handBurst || now - handBurst.startedAt >= HAND_BURST_MS) &&
    !modalEl.classList.contains("open");
}

function activatePhotoSphere() {
  if (treeLighting(performance.now()).star < 1) return false;
  if (photoSphere.target === 1) return true;
  finaleStartedAt = null;
  photoSphere.target = 1;
  canvas.classList.remove("star-hover");
  canvas.classList.add("photo-sphere-mode");
  return true;
}

function returnToTree(now) {
  if (photoSphere.target === 0) return false;
  const { dragId } = photoSphere;
  photoSphere.target = 0;
  photoSphere.handAim = null;
  photoSphere.velocityX = 0;
  photoSphere.velocityY = 0;
  photoSphere.focusHeld = false;
  photoSphere.focusIndex = -1;
  photoSphere.focusUntil = 0;
  photoSphere.dragId = null;
  if (dragId !== null && canvas.hasPointerCapture(dragId)) canvas.releasePointerCapture(dragId);
  canvas.classList.remove("photo-sphere-mode", "dragging");
  if (handBurst) {
    const age = now - handBurst.startedAt;
    if (age < 1750) handBurst = null;
    else if (age < HAND_RETURN_MS) handBurst.startedAt = now - HAND_RETURN_MS;
  }
  return true;
}

function focusNextPhoto() {
  if (!activatePhotoSphere()) return -1;
  if (photoSequenceIndex >= photoSequence.length) {
    photoSequence = Array.from({ length: PHOTO_COUNT }, (_, index) => index);
    for (let index = photoSequence.length - 1; index > 0; index--) {
      const swap = Math.floor(Math.random() * (index + 1));
      [photoSequence[index], photoSequence[swap]] = [photoSequence[swap], photoSequence[index]];
    }
    if (
      photoSequence.length > 1 &&
      photoCards[photoSequence[0]].index === photoSphere.lastFocusIndex
    ) {
      [photoSequence[0], photoSequence[1]] = [photoSequence[1], photoSequence[0]];
    }
    photoSequenceIndex = 0;
  }
  const index = photoSequence[photoSequenceIndex++];
  const card = photoCards[index];
  const { normal } = card;
  if (!card.image && compactFocusedPhoto?.index !== index) {
    const image = new Image();
    compactFocusedPhoto = { index, image };
    image.decoding = "async";
    image.src = card.imageUrl;
  }
  photoSphere.focusIndex = index;
  photoSphere.displayIndex = index;
  photoSphere.lastFocusIndex = index;
  photoSphere.focusUntil = performance.now() + 2600;
  photoSphere.focusHeld = true;
  photoSphere.handAim = null;
  photoSphere.targetRotationY = Math.atan2(normal.x, normal.z) + Math.PI;
  photoSphere.targetRotationX = Math.atan2(-normal.y, Math.hypot(normal.x, normal.z));
  bell([659.25, 783.99, 1046.5][index % 3], 0.08, 1.8);
  return index;
}

function startHandBurst(now) {
  if (!canStartHandBurst(now)) return false;
  const layout = makeParticleText([HAND_MESSAGE], ["#ffe68c"], HAND_TEXT_SIZE,
    Math.min(width * 0.85, 720), treeHeight * 0.28);
  if (!layout) return false;
  const sparks = treeParticles;
  const motion = reduceMotion.matches ? 0 : 1;
  handBurst = {
    startedAt: now,
    layout,
    motion,
    sparks: sparks.map((particle, index) => {
      const perspective = focalLength / (focalLength + particle.z);
      const x = particle.x * perspective * breathingScale;
      const y = treeHeight / 2 + (particle.y * perspective - treeHeight / 2) * breathingScale;
      const angle = Math.atan2(y, x) + (Math.random() - 0.5) * 2.15;
      const power = 0.35 + Math.random() * 0.65;
      const reachX = Math.min(width * 0.34, treeHeight * 0.86);
      const reachY = Math.min(height * 0.27, treeHeight * 0.58);
      const dx = Math.cos(angle) * reachX * power * motion;
      const dy = Math.sin(angle) * reachY * power * motion;
      const target = sampleParticleText(layout, index, sparks.length);
      return {
        particle,
        x, y, dx, dy,
        tx: target.x,
        ty: target.y - treeHeight * 0.055,
        delay: Math.random() * 340,
        radius: 0.58 + Math.random() * (width < 700 ? 0.82 : 1.28),
        phase: Math.random() * Math.PI * 2,
        sprite: textLightSprites[index % 5 === 0 ? 0 : 1],
        glow: index % 7 === 0,
      };
    }),
  };
  bell(392, 0.15, 3.6);
  return true;
}

function fadeHandBurst(progress) {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}

function handBurstTextAlpha(frame) {
  if (!frame) return 0;
  return fadeHandBurst((frame.age - 1390) / 390) *
    (1 - fadeHandBurst(frame.returning * 2.6));
}

function handBurstFrame(now) {
  if (!handBurst) return null;
  const age = now - handBurst.startedAt;
  if (age >= HAND_BURST_MS) {
    handBurst = null;
    return null;
  }
  const returning = fadeHandBurst((age - HAND_RETURN_MS) / (HAND_BURST_MS - HAND_RETURN_MS));
  const sceneAlpha = Math.max(1 - fadeHandBurst(age / 210), fadeHandBurst((returning - 0.54) / 0.46));
  return { age, returning, sceneAlpha };
}

function drawHandBurst(centerX, centerY, frame) {
  if (!frame) return;
  const { age, returning, sceneAlpha } = frame;
  const { sparks, layout, motion } = handBurst;
  const scatter = 1 - (1 - Math.min(1, age / 420)) ** 3;
  const textAlpha = handBurstTextAlpha(frame);
  const ring = motion * fadeHandBurst(age / 75) * (1 - fadeHandBurst((age - 75) / 515));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (ring > 0) {
    const radius = treeHeight * (0.10 + scatter * 0.5);
    ctx.globalAlpha = ring * 0.54;
    ctx.drawImage(LOVE_SPRITE, centerX - radius, centerY - radius, radius * 2, radius * 2);
    ctx.strokeStyle = "#f8cf8c";
    ctx.globalAlpha = ring * 0.52;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, radius, radius * 0.52, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  drawParticleText(layout, centerX, centerY - treeHeight * 0.055, textAlpha * 0.66);
  ctx.globalCompositeOperation = "lighter";
  const trace = motion * Math.max(0, 1 - age / 580) * 0.15;
  for (const spark of sparks) {
    const gather = fadeHandBurst((age - 300 - spark.delay) / 1020);
    const curve = Math.sin(Math.PI * gather) * 0.24;
    const burstX = spark.x + spark.dx * scatter;
    const burstY = spark.y + spark.dy * scatter;
    const drift = Math.sin(age * 0.004 + spark.phase);
    const restX = spark.particle.x * focalLength / (focalLength + spark.particle.z) * breathingScale;
    const restY = treeHeight / 2 + (spark.particle.y * focalLength / (focalLength + spark.particle.z) - treeHeight / 2) * breathingScale;
    const x = centerX + returning * restX +
      (1 - returning) * (burstX * (1 - gather) + spark.tx * gather - spark.dy * curve +
        drift * motion * gather * (1 - 0.74 * gather));
    const y = centerY + returning * restY +
      (1 - returning) * (burstY * (1 - gather) + spark.ty * gather + spark.dx * curve);
    const radius = spark.radius * (0.89 + drift * 0.16 + 0.19 * gather);
    ctx.globalAlpha = (1 - sceneAlpha) * (0.69 + drift * 0.16 + 0.15 * gather);
    if (trace > 0 && spark.glow) {
      ctx.strokeStyle = "#ffe5b4";
      ctx.lineWidth = radius;
      ctx.beginPath();
      ctx.moveTo(x - spark.dx * trace, y - spark.dy * trace);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    const halo = radius * (spark.glow ? 3.7 : 3.1);
    ctx.drawImage(spark.sprite, x - halo, y - halo, halo * 2, halo * 2);
  }
  ctx.restore();
}

function rotatePhotoVector(point, angleY, angleX) {
  const cosY = Math.cos(angleY);
  const sinY = Math.sin(angleY);
  const cosX = Math.cos(angleX);
  const sinX = Math.sin(angleX);
  const x = point.x * cosY - point.z * sinY;
  const z = point.x * sinY + point.z * cosY;
  return {
    x,
    y: point.y * cosX - z * sinX,
    z: point.y * sinX + z * cosX,
  };
}

function drawPhotoSphere(centerX, centerY, sceneAlpha) {
  if (photoSphere.progress < 0.01) return;
  const alpha = photoSphere.progress * sceneAlpha;
  if (alpha < 0.01) return;

  const radius = treeHeight * 0.49 * SPHERE_SIZE_SCALE;
  const rotationY = photoSphere.rotationY;
  const rotationX = photoSphere.rotationX;
  const visibleCards = photoCards
    .filter((card) => card.sphereTile)
    .map((card) => ({
      card,
      normal: rotatePhotoVector(card.normal, rotationY, rotationX),
    }))
    .filter(({ normal }) => normal.z < 0.12)
    .sort((a, b) => b.normal.z - a.normal.z);

  visibleCards.forEach(({ card, normal }) => {
    const focused = card.index === photoSphere.focusIndex;
    const focus = focused ? photoSphere.focusProgress : 0;
    const surface = radius * 0.94;
    const center3d = {
      x: normal.x * surface,
      y: normal.y * surface,
      z: normal.z * surface,
    };
    const right = rotatePhotoVector(card.right, rotationY, rotationX);
    const up = rotatePhotoVector(card.up, rotationY, rotationX);
    const scale = focalLength / (focalLength + center3d.z);
    const cardWidth = treeHeight * (0.105 + (focused ? focus * 0.012 : 0)) * scale;
    const cardHeight = cardWidth * 0.69;
    const horizontal = dpr * cardWidth / SPHERE_CARD_WIDTH;
    const vertical = dpr * cardHeight / SPHERE_CARD_HEIGHT;
    const edgeFade = 1 - fadeHandBurst((normal.z + 0.18) / 0.30);
    const cardOpacity = alpha * edgeFade * (0.66 + Math.max(0, -normal.z) * 0.34);
    const tile = card.sphereTile;

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = cardOpacity;
    ctx.setTransform(
      right.x * horizontal, right.y * horizontal,
      -up.x * vertical, -up.y * vertical,
      dpr * (centerX + center3d.x * scale),
      dpr * (centerY + center3d.y * scale),
    );
    ctx.drawImage(tile, -tile.width / 2, -tile.height / 2);
    ctx.restore();
  });
}

function drawTreePhotos(centerX, centerY, revealProgress, sceneAlpha) {
  const alpha = Math.min(1, revealProgress) * sceneAlpha * (1 - photoSphere.progress);
  if (alpha < 0.015) return;
  const photos = photoCards
    .map((card) => {
      const radius = pineRadius(card.treeLevel) * 0.91;
      const point = rotatePhotoVector(
        {
          x: Math.sin(card.treeAngle) * radius,
          y: (card.treeLevel - 0.5) * treeHeight,
          z: -Math.cos(card.treeAngle) * radius,
        },
        treeRotationY,
        0,
      );
      const scale = focalLength / (focalLength + point.z);
      return { card, point, scale };
    })
    .sort((a, b) => b.point.z - a.point.z);

  photos.forEach(({ card, point, scale }) => {
    const image = card.image;
    const tile = image ? null : card.sphereTile;
    if (!tile && (!image?.complete || !image.naturalWidth)) return;
    const x = centerX + point.x * scale;
    const y = centerY + point.y * scale;
    if (point.z > treeHeight * 0.035) return;
    const width = Math.max(12, treeHeight * 0.035 * scale);
    const height = width * 0.69;
    const tilt = card.treeAngle * 0.12;
    ctx.save();
    ctx.globalAlpha = alpha * (0.72 + Math.min(0.28, -point.z / (treeHeight * 2)));
    ctx.translate(x, y);
    ctx.rotate(tilt);
    if (tile) {
      ctx.drawImage(tile, -width * 0.62, -height * 0.62, width * 1.24, height * 1.24);
      ctx.restore();
      return;
    }
    ctx.shadowColor = "rgba(0,0,0,0.72)";
    ctx.shadowBlur = treeHeight * 0.018;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = "#f4dfb6";
    ctx.fillRect(-width * 0.53, -height * 0.54, width * 1.06, height * 1.08);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.drawImage(image, -width * 0.48, -height * 0.48, width * 0.96, height * 0.96);
    ctx.strokeStyle = "rgba(255,230,177,0.94)";
    ctx.lineWidth = Math.max(0.8, treeHeight * 0.0025);
    ctx.strokeRect(-width * 0.53, -height * 0.54, width * 1.06, height * 1.08);
    ctx.restore();
  });
}

function drawFocusedPhoto(centerX, centerY, sceneAlpha) {
  if (sceneAlpha < 0.015 || photoSphere.displayIndex < 0 || photoSphere.focusProgress < 0.015) return;
  const index = photoSphere.displayIndex;
  const fullImage = photoCards[index].image ?? (compactFocusedPhoto?.index === index ? compactFocusedPhoto.image : null);
  const useAtlas = !fullImage?.complete || !fullImage.naturalWidth;
  const image = useAtlas ? compactPhotoAtlas : fullImage;
  if (!image?.complete || !image.naturalWidth) return;
  const [sourceX, sourceY, sourceWidth, sourceHeight] = useAtlas ? photoAtlasRect(index)
    : [0, 0, image.naturalWidth, image.naturalHeight];

  const maxWidth = width < 700
    ? width * 0.72
    : Math.min(width * 0.38, height * 0.68, 560);
  const maxHeight = Math.min(height * 0.52, 450);
  const fit = Math.min(maxWidth / sourceWidth, maxHeight / sourceHeight);
  const grow = 1 - (1 - photoSphere.focusProgress) ** 3;
  const imageWidth = sourceWidth * fit * grow;
  const imageHeight = sourceHeight * fit * grow;
  const pad = Math.max(8, treeHeight * 0.026) * grow;
  const cardWidth = imageWidth + pad * 2;
  const cardHeight = imageHeight + pad * 2;
  const radius = Math.max(8, pad * 0.42);

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = Math.min(1, photoSphere.focusProgress * 1.4) * sceneAlpha;
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16 * photoSphere.focusProgress;
  ctx.shadowOffsetY = 5 * photoSphere.focusProgress;
  ctx.fillStyle = "#f1e3c5";
  ctx.beginPath();
  ctx.roundRect(centerX - cardWidth / 2, centerY - cardHeight / 2, cardWidth, cardHeight, radius);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.filter = "none";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight,
    centerX - imageWidth / 2, centerY - imageHeight / 2, imageWidth, imageHeight);
  ctx.strokeStyle = "rgba(255,232,183,0.82)";
  ctx.lineWidth = Math.max(0.65, treeHeight * 0.0017);
  ctx.beginPath();
  ctx.roundRect(centerX - cardWidth / 2, centerY - cardHeight / 2, cardWidth, cardHeight, radius);
  ctx.stroke();
  ctx.restore();
}

function treeSpiralTravel(progress) {
  return progress * (0.68 + progress * (0.96 - 0.64 * progress));
}

function treeSpiralAngle(rise) {
  return (rise * TREE_SPIRAL_TURNS * 2 - 0.5) * Math.PI;
}

function treeSpiralPoint(rise, centerX, baseY) {
  const angle = treeSpiralAngle(rise);
  const depth = Math.sin(angle);
  const baseRadius = treeRadius * 1.02 * breathingScale;
  const radius = baseRadius * (1 - rise) ** 0.93;
  const liftFromOrb = (30 + baseRadius * 0.18) * (1 - rise) ** 21;
  return {
    x: centerX + Math.cos(angle) * radius,
    y: baseY - rise * treeHeight - depth * radius * 0.18 - liftFromOrb,
    depth,
  };
}

function drawTreeSpiral(centerX, baseY, reveal, elapsed) {
  const { progress, rise, star } = reveal;
  if (progress === 0 || star === 1) return;
  const strength = Math.min(1, progress * 20) * (1 - star);
  const head = treeSpiralPoint(rise, centerX, baseY);
  const segments = Math.max(1, Math.ceil(rise * (compactScene.matches ? 90 : 140)));
  const front = new Path2D();
  const back = new Path2D();
  let previous = treeSpiralPoint(0, centerX, baseY);
  let previousPath;
  for (let i = 1; i <= segments; i++) {
    const point = treeSpiralPoint(i / segments * rise, centerX, baseY);
    const path = point.depth + previous.depth < 0 ? front : back;
    if (path !== previousPath) path.moveTo(previous.x, previous.y);
    path.lineTo(point.x, point.y);
    previousPath = path;
    previous = point;
  }

  const core = ctx.createLinearGradient(0, baseY + 18, 0, Math.min(baseY - 18, head.y));
  core.addColorStop(0, "rgba(48,165,115,0.48)");
  core.addColorStop(0.54, "rgba(108,224,157,0.73)");
  core.addColorStop(0.83, "rgba(202,251,182,0.89)");
  core.addColorStop(1, "#ffdf80");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = core;
  ctx.globalAlpha = strength * 0.33;
  ctx.lineWidth = 1.4;
  ctx.stroke(back);
  ctx.globalAlpha = strength * 0.12;
  ctx.lineWidth = 9;
  ctx.stroke(front);
  ctx.globalAlpha = strength * 0.24;
  ctx.lineWidth = 4.8;
  ctx.stroke(front);
  ctx.globalAlpha = strength;
  ctx.lineWidth = 2.05;
  ctx.stroke(front);

  const sparkLife = 0.38;
  const first = Math.max(0, Math.ceil((progress - sparkLife) * treeSpiralSparks.length));
  const last = Math.min(treeSpiralSparks.length, Math.ceil(progress * treeSpiralSparks.length));
  for (let i = first; i < last; i++) {
    const spark = treeSpiralSparks[i];
    const age = (progress - i / treeSpiralSparks.length) / sparkLife + star * 0.56;
    if (age >= 1) continue;
    const point = treeSpiralPoint(spark.rise, centerX, baseY);
    const spread = 4 + age * treeRadius * 0.28;
    const x = point.x + spark.dx * spread;
    const y = point.y + spark.dy * spread - age * 16;
    const twinkle = 0.79 + Math.sin(elapsed * 0.016 + i * 2.39) * 0.21;
    const radius = spark.size * (1 - age * 0.46);
    ctx.globalAlpha = strength * (1 - age) * (0.74 - 0.26 * point.depth) * twinkle;
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    if (spark.glows) {
      const halo = radius * 6;
      ctx.drawImage(treeRevealGlow, x - halo, y - halo, halo * 2, halo * 2);
      ctx.fillRect(x - radius * 1.9, y - 0.35, radius * 3.8, 0.7);
      ctx.fillRect(x - 0.35, y - radius * 1.9, 0.7, radius * 3.8);
    }
  }

  const headGlow = 16 + treeHeight * 0.044;
  ctx.globalAlpha = strength * (0.85 - head.depth * 0.15);
  ctx.drawImage(treeRevealGlow, head.x - headGlow, head.y - headGlow, headGlow * 2, headGlow * 2);
  ctx.fillStyle = "#fff3ac";
  ctx.beginPath();
  ctx.arc(head.x, head.y, 2.7 + treeHeight * 0.003, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

window.addEventListener("mousemove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
  canvas.classList.toggle("star-hover", isTreeStarAt(e.clientX, e.clientY, performance.now()));
  tryLightTree(e.clientX, e.clientY, ORB_HOVER_RADIUS);
});
canvas.addEventListener("pointerdown", (e) => {
  if (!photoSphere.target || photoSphere.dragId !== null || !e.isPrimary || e.button !== 0) return;
  photoSphere.handAim = null;
  photoSphere.dragId = e.pointerId;
  photoSphere.lastPointerX = e.clientX;
  photoSphere.lastPointerY = e.clientY;
  photoSphere.lastPointerAt = photoSphere.lastDragAt = performance.now();
  photoSphere.velocityY = 0;
  photoSphere.velocityX = 0;
  canvas.classList.add("dragging");
  canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
});
window.addEventListener("pointermove", (e) => {
  if (photoSphere.dragId !== e.pointerId) return;
  const now = performance.now();
  const interval = Math.max(8, Math.min(60, now - photoSphere.lastPointerAt));
  const dx = e.clientX - photoSphere.lastPointerX;
  const dy = e.clientY - photoSphere.lastPointerY;
  photoSphere.lastPointerX = e.clientX;
  photoSphere.lastPointerY = e.clientY;
  photoSphere.lastPointerAt = photoSphere.lastDragAt = now;
  const yawStep = dx * 0.008;
  const pitch = clampSpherePitch(photoSphere.rotationX + dy * 0.006);
  const pitchStep = pitch - photoSphere.rotationX;
  photoSphere.rotationY += yawStep;
  photoSphere.rotationX = pitch;
  const weight = 1 - Math.exp(-interval / 34);
  const yawSpeed = Math.max(-0.042, Math.min(0.042, yawStep * 16 / interval));
  const pitchSpeed = Math.max(-0.026, Math.min(0.026, pitchStep * 16 / interval));
  photoSphere.velocityY += (yawSpeed - photoSphere.velocityY) * weight;
  photoSphere.velocityX += (pitchSpeed - photoSphere.velocityX) * weight;
  photoSphere.targetRotationY = photoSphere.rotationY;
  photoSphere.targetRotationX = photoSphere.rotationX;
});

function clampSpherePitch(angle) {
  return Math.max(-SPHERE_MAX_PITCH, Math.min(SPHERE_MAX_PITCH, angle));
}

function followHandRotation(aimYaw, aimPitch, dt, responseTime = 31) {
  // A critically damped spring preserves velocity when the camera target changes.
  const response = 1 / responseTime;
  const decay = Math.exp(-response * dt);
  const yawError = photoSphere.rotationY - aimYaw;
  const yawRate = photoSphere.velocityY / 16;
  const yawSpring = yawRate + response * yawError;
  photoSphere.rotationY = aimYaw + (yawError + yawSpring * dt) * decay;
  photoSphere.velocityY = (yawRate - yawSpring * response * dt) * decay * 16;

  const pitchError = photoSphere.rotationX - aimPitch;
  const pitchRate = photoSphere.velocityX / 16;
  const pitchSpring = pitchRate + response * pitchError;
  const pitch = aimPitch + (pitchError + pitchSpring * dt) * decay;
  photoSphere.rotationX = clampSpherePitch(pitch);
  photoSphere.velocityX = pitch === photoSphere.rotationX
    ? (pitchRate - pitchSpring * response * dt) * decay * 16
    : 0;
}

function sphereHandTarget(hand, now) {
  // Advance the aim with the measured hand speed, easing to a stop if the next sample is late.
  const age = Math.max(0, now - hand.receivedAt);
  const windowMs = Math.min(84, hand.sampleInterval * 0.55);
  const lead = 24 + windowMs * (1 - Math.exp(-age / windowMs));
  return [
    hand.yaw + Math.max(-0.25, Math.min(0.25, hand.yawRate * lead)),
    clampSpherePitch(hand.pitch + Math.max(-0.16, Math.min(0.16, hand.pitchRate * lead))),
    Math.max(31, Math.min(66, hand.sampleInterval * 0.39)),
  ];
}

function endSphereDrag(e, useMomentum) {
  if (photoSphere.dragId !== e.pointerId) return;
  const now = performance.now();
  const decay = useMomentum ? Math.exp(-Math.max(0, now - photoSphere.lastPointerAt - 22) / 65) : 0;
  photoSphere.velocityY *= decay;
  photoSphere.velocityX *= decay;
  photoSphere.lastDragAt = now;
  photoSphere.dragId = null;
  canvas.classList.remove("dragging");
}
window.addEventListener("pointerup", (e) => endSphereDrag(e, true));
window.addEventListener("pointercancel", (e) => endSphereDrag(e, false));
canvas.addEventListener("lostpointercapture", (e) => endSphereDrag(e, false));
window.addEventListener("pointerdown", (e) => {
  const radius = e.pointerType === "mouse" ? ORB_HOVER_RADIUS : ORB_TOUCH_RADIUS;
  tryLightTree(e.clientX, e.clientY, radius);
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerType === "touch") setTimeout(() => (mouse.active = false), 600);
});
window.addEventListener("mouseout", () => {
  mouse.active = false;
  canvas.classList.remove("star-hover");
});

function isTreeStarAt(x, y, now) {
  return photoSphere.target === 0 && treeLighting(now).star === 1 &&
    Math.hypot(x - (cx - panX), y - (sceneCenterY() - treeHeight / 2)) <= STAR_TAP_RADIUS;
}

canvas.addEventListener("click", (event) => {
  const now = performance.now();
  if (modalEl.classList.contains("open") || !isTreeStarAt(event.clientX, event.clientY, now)) return;
  starPulseAt = now;
  if (finaleStartedAt === null) {
    if (!nameTargets) buildNameTargets();
    finaleStartedAt = now;
    finaleChord();
  }
});

function resize() {
  handBurst = null;
  width = window.innerWidth;
  height = window.innerHeight;
  const pixelRatioLimit = compactScene.matches ? Math.min(1.25, Math.sqrt(700000 / (width * height))) : 2;
  dpr = Math.min(window.devicePixelRatio || 1, pixelRatioLimit);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // nét hơn trên màn Retina/điện thoại
  cx = width / 2;
  cy = height / 2 - 45;
  treeHeight = Math.min(height * 0.55, 500, width * 0.75);
  treeRadius = treeHeight * 0.45;
  initSceneObjects();
}

function initSceneObjects() {
  const compact = compactScene.matches;
  treeParticles = [];
  bgStars = [];
  nameTargets = null;
  snow = [];
  for (let i = 0; i < (compact ? 45 : 130); i++)
    snow.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.6 + Math.random() * 1.6,
      vy: 0.3 + Math.random() * 0.8,
      ph: Math.random() * 6.28,
      dr: 0.2 + Math.random() * 0.5,
    });
  for (let i = 0; i < (compact ? 55 : 155); i++)
    bgStars.push({
      x: Math.random() * width * 2 - width * 0.5,
      y: Math.random() * height,
      r: Math.random() * 1.2,
      twinkle: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.03,
    });
  const treeParticleCount = compact ? 420 : 900;
  const ornamentCount = Math.round(treeParticleCount * 0.04);
  const garlandCount = Math.round(treeParticleCount * 0.2);
  const sparkCount = compact ? 52 : 120;
  const sparkColors = ["#69db9e", "#b8eed4", "#ffc4d0", "#ffe0a3"];
  treeSpiralSparks = Array.from({ length: sparkCount }, (_, i) => {
    const spreadAngle = Math.random() * Math.PI * 2;
    const spread = Math.sqrt(Math.random());
    return {
      rise: treeSpiralTravel(i / sparkCount),
      dx: Math.cos(spreadAngle) * spread,
      dy: Math.sin(spreadAngle) * spread,
      size: 0.82 + Math.random() ** 2 * 1.95,
      color: sparkColors[i % sparkColors.length],
      glows: i % 9 === 0,
    };
  });
  for (let i = 0; i < treeParticleCount; i++) {
    let level, radius, angle, size, type;
    if (i < ornamentCount) {
      const slot = (i + 0.4) / ornamentCount;
      level = 0.11 + slot * 0.81 + Math.random() * 0.025;
      radius = pineRadius(level) * (0.86 + Math.random() * 0.13);
      angle = i * 2.399963;
      size = (4.4 + Math.random() * 2.7) * Math.max(0.6, Math.min(1.08, treeHeight / 440));
      type = "ornament";
    } else if (i < ornamentCount + garlandCount) {
      const strand = (i - ornamentCount) / Math.max(1, garlandCount - 1);
      level = 0.13 + strand * 0.81 + (Math.random() - 0.5) * 0.012;
      angle = strand * Math.PI * 8.3 + (Math.random() - 0.5) * 0.095 + Math.PI * 0.31;
      radius = pineRadius(level) * (0.87 + Math.random() * 0.042);
      size = (0.77 + Math.random() * 0.87) * 2.1;
      type = "garland";
    } else {
      level = 0.04 + Math.sqrt(Math.random()) * 0.91;
      const profile = pineRadius(level);
      radius = profile * (Math.random() < 0.58 ? 0.79 + Math.random() * 0.21 : Math.sqrt(Math.random()));
      angle = Math.random() * Math.PI * 2;
      const pick = Math.random();
      type = pick < 0.65 ? "needle" : pick > 0.97 ? "spark" : "light";
      size = type === "needle"
        ? (0.64 + Math.random() * 0.95) * 2.25
        : (0.67 + Math.random() * 1.05) * 2.25;
    }
    const x = Math.cos(angle) * radius;
    const y = (level - 0.5) * treeHeight;
    const z = Math.sin(angle) * radius;
    const rise = 1 - level;
    const phaseDelay = (1 - Math.cos(angle - treeSpiralAngle(rise))) * 0.034;
    const colorSlot = (i * 0.61803398875) % 1;
    const band = Math.round(level * 32);
    const accent = i % treeAccentColors.length;
    let sprite, tone;
    if (type === "ornament") {
      if (colorSlot < 0.55) {
        tone = `warm-${Math.floor(band / 8)}`;
        sprite = treeOrnaments[Math.round(level * (treeOrnaments.length - 1))];
      } else {
        tone = `accent-${accent}`;
        sprite = accentOrnaments[accent];
      }
    } else {
      const greenShare = type === "garland" ? 0.57 : 0.70;
      let color;
      if (colorSlot < greenShare) {
        tone = `green-${Math.floor(band / 8)}`;
        color = pineColorBands[band];
      } else if (colorSlot < 0.86) {
        tone = `warm-${Math.floor(band / 8)}`;
        color = warmColorBands[band];
      } else {
        tone = `accent-${accent}`;
        color = treeAccentColors[accent];
      }
      sprite = particleLightSprite(color, type === "needle" ? 0.22 : 0.32);
    }
    treeParticles.push({
      origX: x,
      origY: y,
      origZ: z,
      tone,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      offsetX: 0,
      offsetY: 0,
      type,
      level,
      igniteAt: rise * 0.93 + phaseDelay - 0.035,
      sprite,
      baseSize: compact && type !== "ornament" ? size * 1.08 : size,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.008 + Math.random() * (type === "garland" ? 0.022 : 0.036),
      hoverGlow: 0,
    });
  }
  assignSpherePositions(treeParticles.slice(0, ornamentCount), true);
  assignSpherePositions(treeParticles.slice(ornamentCount), false);
  treeDrawOrder = treeParticles.slice();
}

function assignSpherePositions(particles, outerShell) {
  const sections = Array.from({ length: 8 }, () => []);
  for (let i = 0; i < particles.length; i++) {
    const y = 1 - 2 * (i + 0.5) / particles.length;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * SPHERE_GOLDEN_ANGLE + (outerShell ? 1.2 : 0);
    const x = Math.cos(angle) * ring;
    const z = Math.sin(angle) * ring;
    const section = (x >= 0 ? 1 : 0) + (y >= 0 ? 2 : 0) + (z >= 0 ? 4 : 0);
    sections[section].push({ x, y, z });
  }
  const capacities = sections.map((section) => section.length);
  for (const section of sections) {
    for (let i = section.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [section[i], section[j]] = [section[j], section[i]];
    }
  }

  const byTone = new Map();
  for (const particle of particles) {
    if (!byTone.has(particle.tone)) byTone.set(particle.tone, []);
    byTone.get(particle.tone).push(particle);
  }

  // Rải mỗi sắc trước vào cả tám vùng. Màu hiếm được giữ chỗ trước.
  const groups = [...byTone.values()].sort((a, b) => a.length - b.length);
  for (const group of groups) {
    const used = new Uint16Array(8);
    const start = Math.floor(Math.random() * 8);
    for (const particle of group) {
      let best = -1, lowestFill = Infinity;
      for (let i = 0; i < sections.length; i++) {
        const index = (i + start) % sections.length;
        if (!sections[index].length) continue;
        const fill = used[index] / capacities[index];
        if (fill < lowestFill) {
          lowestFill = fill;
          best = index;
        }
      }
      const point = sections[best].pop();
      used[best]++;
      const radius = treeHeight * SPHERE_SIZE_SCALE *
        (outerShell ? 0.47 + Math.random() * 0.018 : 0.37 + Math.random() * 0.075);
      particle.sphereX = point.x * radius;
      particle.sphereY = point.y * radius;
      particle.sphereZ = point.z * radius;
    }
  }
}
window.addEventListener("resize", () => {
  // bỏ qua việc thanh địa chỉ điện thoại co/giãn, tránh reset cây liên tục
  if (
    Math.abs(window.innerWidth - width) < 1 &&
    Math.abs(window.innerHeight - height) < 120
  )
    return;
  resize();
});
resize();

function drawStar(targetCtx, x, y, radius, points, innerR, angle) {
  targetCtx.save();
  targetCtx.translate(x, y);
  targetCtx.rotate(angle);
  targetCtx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    targetCtx.beginPath();
    targetCtx.moveTo(0, 0);
    const rayLen = i % 2 === 0 ? radius * 3.5 : radius * 1.8;
    targetCtx.lineTo(0, -rayLen);
    const grad = targetCtx.createLinearGradient(0, 0, 0, -rayLen);
    grad.addColorStop(0, "rgba(255,255,255,0.9)");
    grad.addColorStop(1, "rgba(255,200,100,0)");
    targetCtx.strokeStyle = grad;
    targetCtx.stroke();
    targetCtx.rotate(Math.PI / 4);
  }
  targetCtx.beginPath();
  const step = Math.PI / points;
  for (let i = 0; i < 2 * points; i++) {
    const r = i % 2 === 0 ? radius : innerR,
      a = i * step - Math.PI / 2;
    targetCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  targetCtx.closePath();
  const g = targetCtx.createRadialGradient(0, 0, 0, 0, 0, radius);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.2, "#ffffff");
  g.addColorStop(0.6, "#fff0a8");
  g.addColorStop(1, "#ffb64b");
  targetCtx.fillStyle = g;
  targetCtx.fill();
  targetCtx.restore();
}

const treeStarImage = document.createElement("canvas");
treeStarImage.width = treeStarImage.height = 304;
const treeStarImageRadius = 40;
drawStar(treeStarImage.getContext("2d"), 152, 152, treeStarImageRadius, 8, 14, 0);

let lastTime = 0,
  nextCompactFrame = 0,
  startTs = null;
function animate(ts) {
  requestAnimationFrame(animate);
  if (compactScene.matches) {
    if (ts + 1 < nextCompactFrame) return;
    const missedFrame = !nextCompactFrame || ts - nextCompactFrame >= COMPACT_FRAME_MS;
    nextCompactFrame = (missedFrame ? ts : nextCompactFrame) + COMPACT_FRAME_MS;
  }
  if (!startTs) startTs = ts;
  const elapsed = ts - startTs;
  const delta = ts - lastTime;
  const dt = !lastTime || delta > 250 ? 16 : Math.min(delta, 50);
  lastTime = ts;
  const timeScale = dt / 16;
  if (modalEl.classList.contains("open")) return;

  if (isTreeLit) globalTreeGlow += (1 - globalTreeGlow) * 0.02 * timeScale;
  if (mouse.active && photoSphere.target === 0) {
    targetPanX = (mouse.x - cx) * 0.05;
    targetPanY = (mouse.y - cy) * 0.05;
  } else {
    targetPanX = 0;
    targetPanY = 0;
  }
  panX += (targetPanX - panX) * 0.04 * timeScale;
  panY += (targetPanY - panY) * 0.04 * timeScale;
  const projCx = cx - panX,
    projCy = sceneCenterY(),
    baseY = projCy + treeHeight / 2,
    sY = projCy - treeHeight / 2;
  const now = performance.now();
  const reveal = treeLighting(now);
  const handFrame = handBurstFrame(now);
  const treeAlpha = handFrame?.sceneAlpha ?? 1;

  if (hintEl) {
    const showStarHint = reveal.star === 1 && photoSphere.target === 0 &&
      finaleStartedAt === null && letterRevealAt === null;
    if (!isTreeLit || showStarHint) {
      const copy = showStarHint ? HINT_STAR : HINT_ORB;
      if (hintEl.textContent !== copy) hintEl.textContent = copy;
      hintEl.style.top = baseY + 36 + "px";
    }
    hintEl.classList.toggle("show", !isTreeLit || showStarHint);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#050a13";
  ctx.fillRect(0, 0, width, height);
  const skyAlpha = 0.80 - Math.max(nameMorph, 1 - treeAlpha) * 0.32;
  const drift = reduceMotion.matches ? 0 : Math.sin(elapsed * 0.00014) * width * 0.025;
  ctx.globalAlpha = skyAlpha;
  ctx.drawImage(skyBackground, -width * 0.07 + drift - panX * 0.25, -height * 0.06, width * 1.14, height * 1.08);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  bgStars.forEach((s) => {
    s.twinkle += s.speed * timeScale;
    ctx.globalAlpha = 0.2 + ((Math.sin(s.twinkle) + 1) / 2) * 0.6;
    ctx.beginPath();
    ctx.arc(s.x - panX * 0.1, s.y - panY * 0.1, s.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  ctx.globalCompositeOperation = "lighter";
  if (shootingStars.length < 2 && Math.random() < 0.004 * timeScale)
    shootingStars.push({
      x: Math.random() * width * 1.5,
      y: 0,
      vx: -15 - Math.random() * 10,
      vy: 8 + Math.random() * 5,
      life: 1.0,
    });
  shootingStars.forEach((ss) => {
    ss.x += ss.vx * timeScale;
    ss.y += ss.vy * timeScale;
    ss.life -= 0.015 * timeScale;
    if (ss.life > 0) {
      ctx.beginPath();
      let tailX = ss.x - ss.vx * 4,
        tailY = ss.y - ss.vy * 4,
        grad = ctx.createLinearGradient(ss.x, ss.y, tailX, tailY);
      grad.addColorStop(0, `rgba(255, 255, 255, ${ss.life})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5;
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }
  });
  shootingStars = shootingStars.filter((ss) => ss.life > 0);

  ctx.globalCompositeOperation = "source-over";

  if (isTreeLit) {
    const glowWidth = treeRadius * 3.8;
    const glowHeight = treeHeight * 1.65;
    ctx.globalAlpha = globalTreeGlow * (0.65 + reveal.rise * 0.33);
    ctx.drawImage(treeBackdropGlow, projCx - glowWidth / 2, projCy - glowHeight / 2, glowWidth, glowHeight);
    ctx.globalAlpha = 1;
  }

  drawWinterHills(ctx, baseY, globalTreeGlow);

  if (isTreeLit) {
    const groundWidth = treeRadius * 3.4;
    const groundHeight = treeHeight * 0.16;
    ctx.globalAlpha = globalTreeGlow * 0.52 * (1 - photoSphere.progress * 0.7);
    ctx.drawImage(treeFloorGlow, projCx - groundWidth / 2, baseY + 6 - groundHeight / 2, groundWidth, groundHeight);
    ctx.globalAlpha = 1;
  }

  if (!isTreeLit) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 0.003);
    const radius = 40 + pulse * 10;
    ctx.drawImage(treeRevealGlow, projCx - radius, baseY - 30 - radius, radius * 2, radius * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.7 + pulse * 0.3})`;
    ctx.beginPath();
    ctx.arc(projCx, baseY - 30, 2.5 + pulse * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawSnow(timeScale);
    return;
  }

  treeRotationY -= 0.0018 * timeScale;
  starRotation += 0.003 * timeScale;
  breathingScale = 1 + 0.02 * Math.sin(elapsed * 0.0025);
  const sphereEase = 1 - Math.exp(-dt / (photoSphere.target === 1 ? 355 : 210));
  photoSphere.progress += (photoSphere.target - photoSphere.progress) * sphereEase;
  if (Math.abs(photoSphere.target - photoSphere.progress) < 0.002) photoSphere.progress = photoSphere.target;
  if (photoSphere.focusIndex >= 0 && !photoSphere.focusHeld && now >= photoSphere.focusUntil) {
    photoSphere.focusIndex = -1;
  }
  photoSphere.focusProgress +=
    ((photoSphere.focusIndex >= 0 ? 1 : 0) - photoSphere.focusProgress) * Math.min(1, 0.065 * timeScale);
  if (photoSphere.focusIndex < 0 && photoSphere.focusProgress < 0.015) {
    photoSphere.displayIndex = -1;
  }
  const handAim = photoSphere.handAim;
  if (handAim && now > handAim.validUntil) photoSphere.handAim = null;
  if (photoSphere.target > 0 && photoSphere.dragId === null) {
    if (photoSphere.focusIndex >= 0) {
      photoSphere.velocityX = 0;
      photoSphere.velocityY = 0;
      const yawDelta = Math.atan2(
        Math.sin(photoSphere.targetRotationY - photoSphere.rotationY),
        Math.cos(photoSphere.targetRotationY - photoSphere.rotationY),
      );
      photoSphere.rotationY += yawDelta * Math.min(1, 0.048 * timeScale);
      photoSphere.rotationX +=
        (photoSphere.targetRotationX - photoSphere.rotationX) * Math.min(1, 0.048 * timeScale);
    } else if (photoSphere.handAim) {
      const [aimYaw, aimPitch, responseTime] = sphereHandTarget(handAim, now);
      followHandRotation(aimYaw, aimPitch, dt, responseTime);
      photoSphere.lastDragAt = now;
    } else {
      const idleSpeed = !reduceMotion.matches && now - photoSphere.lastDragAt > 1150 ? 0.0027 : 0;
      const friction = Math.exp(-dt / 240);
      const coast = (1 - friction) * 240 / 16;
      photoSphere.rotationY += idleSpeed * timeScale + (photoSphere.velocityY - idleSpeed) * coast;
      const pitch = photoSphere.rotationX + photoSphere.velocityX * coast;
      photoSphere.velocityY = idleSpeed + (photoSphere.velocityY - idleSpeed) * friction;
      photoSphere.velocityX *= friction;
      photoSphere.rotationX = clampSpherePitch(pitch);
      if (pitch !== photoSphere.rotationX) photoSphere.velocityX = 0;
    }
  }

  if (finaleStartedAt !== null && now - finaleStartedAt >= FINALE_MS) finaleStartedAt = null;
  if (finaleStartedAt !== null && !nameTargets) buildNameTargets();
  const finaleAge = finaleStartedAt === null ? -1 : now - finaleStartedAt;
  const morphEase = 1 - Math.exp(-dt / 360);
  mA += ((finaleAge >= 350 && finaleAge < 3600 ? 1 : 0) - mA) * morphEase;
  mB += ((finaleAge >= 3600 && finaleAge < 7050 ? 1 : 0) - mB) * morphEase;
  nameMorph = Math.max(mA, mB);

  if (!letterShown) {
    if (letterRevealAt === null && nameTargets?.a && mA >= 0.95 &&
        photoSphere.target === 0 && photoSphere.progress < 0.08) {
      letterRevealAt = now + LETTER_REVEAL_DELAY_MS;
    }
    if (letterRevealAt !== null && now >= letterRevealAt) {
      letterShown = true;
      letterBtn.classList.add("show");
    }
  }

  const sinA = Math.sin(treeRotationY);
  const cosA = Math.cos(treeRotationY);
  const sphereProgress = photoSphere.progress;
  const cosYaw = Math.cos(photoSphere.rotationY);
  const sinYaw = Math.sin(photoSphere.rotationY);
  const cosPitch = Math.cos(photoSphere.rotationX);
  const sinPitch = Math.sin(photoSphere.rotationX);
  const toFirstLine = mA * mA * (3 - 2 * mA);
  const toSecondLine = mB * mB * (3 - 2 * mB);
  const hoverTree = mouse.active && nameMorph < 0.30 && sphereProgress < 0.15;
  const breathingY = baseY + (projCy - baseY) * breathingScale;
  treeParticles.forEach((p) => {
    if (sphereProgress === 1) {
      const sphereZ = p.sphereX * sinYaw + p.sphereZ * cosYaw;
      p.x = p.sphereX * cosYaw - p.sphereZ * sinYaw;
      p.y = p.sphereY * cosPitch - sphereZ * sinPitch;
      p.z = p.sphereY * sinPitch + sphereZ * cosPitch;
      p.twinklePhase += p.twinkleSpeed * timeScale;
      return;
    }
    let x = p.origX * cosA - p.origZ * sinA;
    let y = p.origY;
    let z = p.origX * sinA + p.origZ * cosA;
    if (nameMorph > 0.001) {
      if (p.txa !== undefined) {
        x += (p.txa - x) * toFirstLine;
        y += (p.tya - y) * toFirstLine;
        z *= 1 - toFirstLine;
      }
      if (p.txb !== undefined) {
        x += (p.txb - x) * toSecondLine;
        y += (p.tyb - y) * toSecondLine;
        z *= 1 - toSecondLine;
      }
    }
    if (sphereProgress > 0) {
      const sphereX = p.sphereX * cosYaw - p.sphereZ * sinYaw;
      const depth = p.sphereX * sinYaw + p.sphereZ * cosYaw;
      x += (sphereX - x) * sphereProgress;
      y += (p.sphereY * cosPitch - depth * sinPitch - y) * sphereProgress;
      z += (p.sphereY * sinPitch + depth * cosPitch - z) * sphereProgress;
    }
    p.hoverGlow = 0;
    if (hoverTree) {
      const scale = focalLength / (focalLength + z) * breathingScale;
      const dx = projCx + x * scale - mouse.x;
      const dy = breathingY + y * scale - mouse.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared > 0 && distanceSquared < 3600) {
        const distance = Math.sqrt(distanceSquared);
        const force = 1 - distance / 60;
        p.vx += (dx / distance) * force * 0.8;
        p.vy += (dy / distance) * force * 0.8;
        p.hoverGlow = force;
      }
    }
    p.vx = (p.vx - p.offsetX * 0.06) * 0.88;
    p.vy = (p.vy - p.offsetY * 0.06) * 0.88;
    p.offsetX += p.vx;
    p.offsetY += p.vy;
    p.x = x + p.offsetX;
    p.y = y + p.offsetY;
    p.z = z;
    p.twinklePhase += p.twinkleSpeed * timeScale;
  });

  // A stable draw order avoids layer flicker as the sphere rotates.
  const drawOrder = sphereProgress >= 0.75 ? treeParticles : treeDrawOrder;
  if (drawOrder === treeDrawOrder && frameN++ % 3 === 0) treeDrawOrder.sort((a, b) => b.z - a.z);

  const travelingLight = reveal.progress < 1 ? reveal.rise : (elapsed * 0.00023) % 1.35 - 0.16;
  const textBlend = nameMorph * (1 - photoSphere.progress);
  ctx.globalCompositeOperation = "source-over";
  if (nameTargets && textBlend > 0.60) {
    const textY = breathingY - treeHeight * 0.035 * breathingScale;
    const backing = treeAlpha * (1 - sphereProgress) * 0.71;
    drawParticleText(nameTargets.a, projCx, textY, backing * fadeHandBurst((mA - 0.62) / 0.35), breathingScale);
    drawParticleText(nameTargets.b, projCx, textY, backing * fadeHandBurst((mB - 0.62) / 0.35), breathingScale);
  }
  drawOrder.forEach((p) => {
    if (reveal.progress === 0 || treeAlpha === 0) return;
    const ignition = treeAlpha * (reveal.progress === 1
      ? 1
      : Math.max(0, Math.min(1, (reveal.rise - p.igniteAt) / 0.095)));
    if (ignition === 0) return;

    const scale = focalLength / (focalLength + p.z) * breathingScale;
    const x = projCx + p.x * scale;
    const y = breathingY + p.y * scale;
    const size = p.baseSize * scale * (1 + p.hoverGlow * 0.40);
    const depth = Math.max(0.40, Math.min(1, 0.83 - (p.z / treeRadius) * 0.27));
    const blink = 0.5 + Math.sin(p.twinklePhase) * 0.5;
    const ornament = p.type === "ornament";
    const garland = p.type === "garland";
    const textSprite = mB > mA ? p.tspb : p.tspa;
    const textWeight = textSprite ? textBlend : 0;

    if (textWeight < 0.99) {
      if (ornament) {
        const radius = size * 1.34;
        ctx.globalAlpha = Math.min(1, globalTreeGlow * ignition * (0.65 + depth * 0.35)) * (1 - textWeight);
        ctx.drawImage(p.sprite, x - radius, y - radius * 1.14, radius * 2, radius * 2.11);
      } else {
        const sweep = garland ? Math.max(0, 1 - Math.abs(1 - p.level - travelingLight) * 11) : 0;
        const light = (0.63 + blink * 0.37 + sweep * sweep * 0.26) * depth * globalTreeGlow;
        const strength = Math.min(1, light + p.hoverGlow * 0.55);
        const halo = size * (garland ? 3.45 : 3.05);
        ctx.globalAlpha = strength * ignition * (1 - textWeight);
        ctx.drawImage(p.sprite, x - halo, y - halo, halo * 2, halo * 2);

        if (p.type === "spark" && blink > 0.65) {
          ctx.globalAlpha *= (blink - 0.65) / 0.35 * 0.65;
          ctx.fillStyle = "#fff5df";
          ctx.fillRect(x - size * 1.2, y - 0.35, size * 2.4, 0.7);
          ctx.fillRect(x - 0.35, y - size * 1.2, 0.7, size * 2.4);
        }
      }
    }

    if (textWeight > 0.01) {
      const halo = Math.min(size, 2.95) * (2.55 + textWeight * 0.35);
      ctx.globalAlpha = ignition * textWeight * (0.94 + blink * 0.06);
      ctx.drawImage(textSprite, x - halo, y - halo, halo * 2, halo * 2);
    }
  });
  ctx.globalAlpha = 1;

  if (reveal.star > 0 && treeAlpha > 0) {
    const pulse = starPulseAt === null ? 0 : Math.max(0, 1 - (now - starPulseAt) / 850) ** 2;
    const arrival = 1 - (1 - reveal.star) ** 3;
    const presence = arrival * globalTreeGlow * treeAlpha;
    const pop = 0.42 + 0.58 * arrival + Math.sin(reveal.star * Math.PI) * 0.18 + pulse * 0.15;
    const starY = sY + (breathingY - sY) * sphereProgress;
    const radius = treeHeight * (0.063 - sphereProgress * 0.021) * breathingScale * pop;
    const glowRadius = treeHeight * (0.31 - sphereProgress * 0.08 + pulse * 0.18);
    const starSize = treeStarImage.width * radius / treeStarImageRadius;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = presence * (0.55 + pulse * 0.4);
    ctx.drawImage(treeStarGlow, projCx - glowRadius, starY - glowRadius, glowRadius * 2, glowRadius * 2);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = presence;
    ctx.translate(projCx, starY);
    ctx.rotate(starRotation);
    ctx.drawImage(treeStarImage, -starSize / 2, -starSize / 2, starSize, starSize);
    ctx.restore();
  }
  drawTreePhotos(projCx, projCy, reveal.progress, treeAlpha * (1 - nameMorph));
  drawPhotoSphere(projCx, projCy, treeAlpha);
  drawTreeSpiral(projCx, baseY, reveal, elapsed);
  drawFocusedPhoto(width / 2, height / 2, treeAlpha);
  drawHandBurst(projCx, projCy, handFrame);

  ctx.globalCompositeOperation = "source-over";
  drawSnow(timeScale);
}

requestAnimationFrame(animate);
