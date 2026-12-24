/* =====================================================================
   EASY TO CHANGE: your name, the small note in the header, and the records.
   One record per line: Title | artist | genre | year | sleeve colour.
   The cover row and the shelf both follow this order.
   ===================================================================== */
const CONFIG = {
  name: "Eseohen",
  note: "Picked by Claude"
};

const RECORDS = `
Feeling Good|Nina Simone|Jazz|1965|#1d2f5f
God Only Knows|The Beach Boys|Pop|1966|#7fb2a0
Water No Get Enemy|Fela Kuti|Afrobeat|1975|#e0a526
As|Stevie Wonder|Soul|1976|#c4532d
Dreams|Fleetwood Mac|Rock|1977|#cdb9d6
Lovely Day|Bill Withers|Soul|1977|#f2c14b
This Must Be the Place|Talking Heads|New wave|1983|#d8342b
Running Up That Hill|Kate Bush|Art pop|1985|#6b3f7c
Sodade|Cesária Évora|Morna|1992|#2a86a8
Teardrop|Massive Attack|Trip-hop|1998|#23262b
Weird Fishes / Arpeggi|Radiohead|Alternative|2007|#1f5c4d
Pink + White|Frank Ocean|R&B|2016|#efa3b0`.trim().split("\n").map((line, shelfIndex) => {
  const [title, artist, genre, year, color] = line.split("|");
  return { title, artist, genre, year: +year, color, shelfIndex };
});
/* ===================== end of the easy part ========================== */


/* ---------- Small helpers ---------- */
const $ = id => document.getElementById(id);
const scene = $("scene");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const ms = t => reducedMotion.matches ? 0 : t;
const escapeText = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex) {
  const [r, g, b] = rgb(hex).map(v => {
    v /= 255;
    return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

const isLight = hex => luminance(hex) > .3;
const textOn = hex => isLight(hex) ? "#17181c" : "#f6f3ec";

/* amount above 0 mixes towards white, below 0 towards black */
function shade(hex, amount) {
  const target = amount > 0 ? 255 : 0;
  const mixed = rgb(hex).map(v => Math.round(v + (target - v) * Math.abs(amount)));
  return `rgb(${mixed.join(",")})`;
}

const usingKeys = () => scene.classList.contains("keys");
addEventListener("pointerdown", () => scene.classList.remove("keys"), true);
addEventListener("keydown", e => { if (e.key === "Tab") scene.classList.add("keys"); }, true);

/* The same number always gives the same "random" value between 0 and 1 */
function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}


/* ---------- Sleeves: one solid colour each ---------- */
function coverMarkup(album) {
  return `<div style="width:100%;height:100%;border-radius:inherit;background:${album.color}"></div>`;
}



/* ---------- Header ---------- */
$("name").textContent = CONFIG.name;
$("count").textContent = `${RECORDS.length} records`;
$("note").textContent = CONFIG.note;
$("avatar").textContent = CONFIG.name[0];

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function tick() {
  const now = new Date();
  $("time").textContent = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, "0")).join(":");
  $("date").textContent = `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
}
tick();
setInterval(tick, 15000);


/* ---------- Geometry, all in canvas pixels ---------- */
const CANVAS = { w: 1600, h: 893 };
const WALL = { left: 240, right: 1360, top: 62, bottom: 640 };
const LEDGE = { left: 397, right: 1203, foot: 669 };
const WIDGET = { w: 400, h: 545, foot: 692 };   // the part of the canvas a small frame shows
const PITCH = 27;            // one spine plus its gap
const SPINE_W = 25.6;
const SLEEVE = 260;
const TEXT_BOTTOM = 521;     // foot of the title and player, just clear of a raised spine

const view = {};             // filled in by layout()
let shelfStart = 0;          // first spine shown when the shelf does not fit

function layout() {
  const vw = scene.clientWidth, vh = scene.clientHeight;
  if (!vw || !vh) return;

  // Scale the canvas so the photo covers the window, centred
  let scale = Math.max(vw / CANVAS.w, vh / CANVAS.h);
  let offY = (vh - CANVAS.h * scale) / 2;

  // Widget size: covering the window would make everything tiny, so move in on the records and shelf
  const widget = scale < .72 && vh < 620;
  if (widget) {
    scale = Math.min(vh / WIDGET.h, vw / WIDGET.w);
    offY = vh - Math.max(WIDGET.foot, vh / scale / 2 + WIDGET.foot - WIDGET.h / 2) * scale;
  }
  scene.classList.toggle("widget", widget);
  scene.style.setProperty("--t", widget ? clamp(.95 / scale, 1, 1.5).toFixed(2) : 1);
  const offX = (vw - CANVAS.w * scale) / 2;
  $("canvas").style.transform = `translate(${offX}px, ${offY}px) scale(${scale})`;

  // The part of the canvas that can be seen
  const seenL = -offX / scale, seenR = seenL + vw / scale, seenT = -offY / scale;

  // The interface box: the visible part of the wall, 8 px in from the window edge
  const left = Math.max(WALL.left, seenL + 8);
  const right = Math.min(WALL.right, seenR - 8);
  const top = Math.max(WALL.top, seenT + 8);
  const width = right - left;
  const compact = width < 700;
  Object.assign(view, { scale, left, right, top, width, centre: (left + right) / 2, compact });
  scene.classList.toggle("compact", compact);
  scene.classList.toggle("snug", width < 900);

  for (const id of ["wall", "wallFront"]) {
    const s = $(id).style;
    s.left = left + "px";
    s.top = top + "px";
    s.width = width + "px";
    s.height = WALL.bottom - top + "px";
  }

  // The cover row is clipped by the wall itself, not by the 8 px inset
  $("row").style.left = Math.max(WALL.left, seenL) - left + "px";
  $("row").style.right = right - Math.min(WALL.right, seenR) + "px";
  $("row").style.top = 220 - top + (widget ? 0 : top - WALL.top) + "px";
  $("hint").style.top = 500 - top + "px";

  // Shelf: as many spines as fit in the visible ledge
  const ledgeL = Math.max(LEDGE.left, seenL + 8), ledgeR = Math.min(LEDGE.right, seenR - 8);
  view.count = clamp(Math.floor((ledgeR - ledgeL) / PITCH), 1, RECORDS.length);
  view.shelfX = ledgeL + (ledgeR - ledgeL - view.count * PITCH) / 2;
  $("board").style.left = ledgeL + "px";
  $("board").style.width = ledgeR - ledgeL + "px";
  shelfStart = clamp(shelfStart, 0, RECORDS.length - view.count);
  if (current >= 0) bringIntoShelf(current);
  drawShelfWindow();

  // Pulled record: sleeve centre is 30 px left of the wall's centre. When the wall is
  // too narrow for sleeve, disc and arm together, it moves left and then shrinks to fit.
  const reachL = SLEEVE / 2, reachR = 293;
  const k = Math.min(widget && compact ? .82 : 1, (width - 4) / (reachL + reachR));
  view.stageScale = k;
  view.stageX = Math.max(left + 2 + reachL * k, Math.min(view.centre - 30, right - 2 - reachR * k));
  view.stageY = top + (widget ? 24 * 1.5 + 6 : compact ? 94 : 143) + SLEEVE / 2 * k;
  $("stage").style.transform = `translate(${view.stageX}px, ${view.stageY}px) scale(${k})`;

  // Title block and player
  const room = view.stageX - reachL * k - (left + 28) - 6;   // space left of the sleeve
  const titleW = compact ? width * .58 : Math.min(318, room);
  $("info").style.width = titleW + "px";
  view.titleSize = compact ? 27 : 44 * Math.min(1, titleW / 318);
  fitTitle();
  $("info").style.bottom = $("player").style.bottom = WALL.bottom - TEXT_BOTTOM + "px";
}


/* 44 px (27 px on a narrow wall). One very long word shrinks a touch so it stays clear of the sleeve. */
function fitTitle() {
  const h = $("infoTitle");
  h.style.fontSize = view.titleSize + "px";
  const over = h.scrollWidth / h.clientWidth;
  if (over > 1) h.style.fontSize = view.titleSize / over + "px";
  // On a phone the title sits under the sleeve: shrink it until it no longer touches
  for (let i = 0; view.compact && i < 14; i++) {
    const free = TEXT_BOTTOM - (view.stageY + SLEEVE / 2 * view.stageScale) - 10;
    if ($("info").offsetHeight <= free) break;
    h.style.fontSize = parseFloat(h.style.fontSize) * .94 + "px";
  }
}


/* ---------- Wall view: the cover row ---------- */
const COVER_STEP = 129;      // 120 px cover + 9 px gap
const row = $("row");
let focus = 5;               // the sixth cover

const covers = RECORDS.map((album, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "cover";
  b.setAttribute("aria-label", `${album.title} by ${album.artist}`);
  b.innerHTML = coverMarkup(album);
  b.addEventListener("click", () => {
    if (justDragged) return;
    i === focus ? pull(album.shelfIndex) : setFocus(i);
  });
  b.addEventListener("focus", () => { if (usingKeys()) setFocus(i); });
  row.insertBefore(b, $("caption"));
  return b;
});

function setFocus(i) {
  focus = clamp(i, 0, covers.length - 1);
  covers.forEach((cover, n) => {
    const d = n - focus;
    cover.style.translate = `${d * COVER_STEP + Math.sign(d) * 22}px 0`;
    cover.classList.toggle("focused", d === 0);
  });
  const a = RECORDS[focus];
  $("caption").innerHTML = `<b>${escapeText(a.artist)}</b><span>${escapeText(a.title)}</span><span class="year">${a.year}</span>`;
}

setFocus(focus);

/* Drag: one cover per 129 px */
let drag = null, justDragged = false;

row.addEventListener("pointerdown", e => {
  if (e.button !== 0) return;
  justDragged = false;
  drag = { x: e.clientX, from: focus, moved: false, id: e.pointerId };
});

row.addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = (e.clientX - drag.x) / view.scale;
  if (!drag.moved && Math.abs(dx) > 6) {
    drag.moved = true;
    row.setPointerCapture(e.pointerId);
    row.classList.add("dragging");
  }
  if (drag.moved) {
    const target = clamp(drag.from - Math.round(dx / COVER_STEP), 0, covers.length - 1);
    if (target !== focus) setFocus(target);
  }
});

function endDrag() {
  if (!drag) return;
  justDragged = drag.moved;                       // swallow the click that follows a drag
  setTimeout(() => { justDragged = false; }, 50);
  drag = null;
  row.classList.remove("dragging");
}
row.addEventListener("pointerup", endDrag);
row.addEventListener("pointercancel", endDrag);

/* Wheel or trackpad: one step per gesture. A gesture ends after 140 ms of silence. */
let wheelBusy = false, wheelTimer = 0;

scene.addEventListener("wheel", e => {
  if (e.ctrlKey) return;                          // leave browser zoom alone
  e.preventDefault();
  if (current >= 0) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => { wheelBusy = false; }, 140);
  if (wheelBusy || Math.abs(delta) < 3) return;
  wheelBusy = true;
  setFocus(focus + Math.sign(delta));
}, { passive: false });


/* ---------- The shelf ---------- */
const spines = RECORDS.map((album, i) => {
  album.height = 101 + Math.round(seeded(i + 1) * 10);
  album.lean = (seeded(i + 101) * 2 - 1) * .85;

  const b = document.createElement("button");
  b.type = "button";
  b.className = "spine";
  b.setAttribute("aria-label", `${album.title} by ${album.artist}`);
  b.style.left = i * PITCH + "px";
  b.style.height = album.height + "px";
  b.style.transform = `rotate(${album.lean.toFixed(2)}deg)`;
  b.innerHTML = `<span class="spine-body" style="background:${album.color};color:${textOn(album.color)}">
    <span class="glyph"></span>
    <span class="spine-text"><span class="spine-line"><span class="spine-title">${escapeText(album.title)}</span><span class="spine-artist">${escapeText(album.artist)}</span></span></span>
  </span>`;

  b.addEventListener("click", () => {
    if (slid) return;
    hideTooltip();
    i === current ? putBack() : pull(i);
  });
  b.addEventListener("focus", () => { if (usingKeys()) showTooltip(i); });
  b.addEventListener("blur", hideTooltip);
  $("strip").append(b);
  return b;
});

/* ---------- Slide along the shelf ----------
   Finger or mouse: whatever spine is under it rises, with a soft wave through its neighbours.
   On a touch screen, letting go after a slide pulls that record. Near the ends the shelf scrolls by itself. */
const strip = $("strip");
let slide = null, slid = false, edgeTimer = 0;

function spineAt(clientX) {
  const x = (clientX - $("shelf").getBoundingClientRect().left) / view.scale / PITCH;
  return clamp(shelfStart + x - .5, shelfStart - .4, shelfStart + view.count - .6);
}
function wave(at) {
  spines.forEach((el, i) => {
    const d = i - at, lift = 27 * Math.exp(-d * d / 2.6);
    el.style.setProperty("--lift", lift > .4 ? lift.toFixed(1) : 0);
  });
  const i = clamp(Math.round(at), 0, RECORDS.length - 1);
  showTooltip(i);
  return i;
}
function calm() {
  spines.forEach(el => el.style.setProperty("--lift", 0));
  strip.classList.remove("sliding");
  hideTooltip();
  clearInterval(edgeTimer);
  edgeTimer = 0;
}
function edge() {
  if (!slide || !slide.moved) return;
  const x = (slide.x - $("shelf").getBoundingClientRect().left) / view.scale;
  const go = x < PITCH * 1.6 ? -1 : x > (view.count - 1.6) * PITCH ? 1 : 0;
  const next = clamp(shelfStart + go, 0, RECORDS.length - view.count);
  if (next !== shelfStart) { shelfStart = next; drawShelfWindow(); slide.at = wave(spineAt(slide.x)); }
}
strip.addEventListener("pointerdown", e => {
  slid = false;
  if (e.pointerType === "mouse") return;
  slide = { id: e.pointerId, from: e.clientX, x: e.clientX, moved: false, at: -1 };
  strip.classList.add("sliding");
  slide.at = wave(spineAt(e.clientX));
});
strip.addEventListener("pointermove", e => {
  if (e.pointerType === "mouse") { strip.classList.add("sliding"); wave(spineAt(e.clientX)); return; }
  if (!slide || e.pointerId !== slide.id) return;
  slide.x = e.clientX;
  if (!slide.moved && Math.abs(e.clientX - slide.from) > 5) {
    slide.moved = true;
    strip.setPointerCapture(e.pointerId);
    edgeTimer = setInterval(edge, 110);
  }
  slide.at = wave(spineAt(e.clientX));
});
function letGo(e) {
  if (!slide || e.pointerId !== slide.id) return;
  const { moved, at } = slide;
  slide = null;
  calm();
  if (moved && e.type === "pointerup") {
    slid = true;                                   // swallow the click that follows
    setTimeout(() => { slid = false; }, 60);
    if (at !== current) pull(at);
  }
}
strip.addEventListener("pointerup", letGo);
strip.addEventListener("pointercancel", letGo);
strip.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") calm(); });

function fitSpineText() {
  for (const s of spines) {
    const line = s.querySelector(".spine-line");
    const ratio = Math.min(1, line.parentNode.clientHeight / line.offsetHeight);
    line.style.transform = ratio < 1 ? `scaleY(${ratio.toFixed(3)})` : "";
  }
}
fitSpineText();
document.fonts.ready.then(fitSpineText);

const spineCentre = i => view.shelfX + (i - shelfStart) * PITCH + SPINE_W / 2;

function drawShelfWindow() {
  $("shelf").style.left = view.shelfX + "px";
  $("shelf").style.width = view.count * PITCH + "px";
  $("strip").style.transform = `translateX(${-shelfStart * PITCH}px)`;
  spines.forEach((s, i) => s.classList.toggle("off", i < shelfStart || i >= shelfStart + view.count));
}

/* On a narrow screen a cover may belong to a spine that is not showing: slide the shelf to it */
function bringIntoShelf(i) {
  if (i >= shelfStart && i < shelfStart + view.count) return;
  shelfStart = clamp(i - Math.floor(view.count / 2), 0, RECORDS.length - view.count);
  drawShelfWindow();
}

function showTooltip(i) {
  if (i === current) return;                      // its title is already on the wall
  const album = RECORDS[i], t = $("tooltip");
  t.innerHTML = `<b>${escapeText(album.title)}</b><span>${escapeText(album.artist)}</span>`;
  const w = t.offsetWidth, h = t.offsetHeight;
  const x = clamp(spineCentre(i) - w / 2, view.left, view.right - w);
  t.style.transform = `translate(${x}px, ${LEDGE.foot - album.height - 27 - 7 - h}px)`;
  t.classList.add("show");
  $("hint").style.opacity = 0;
}

function hideTooltip() { $("tooltip").classList.remove("show"); $("hint").style.opacity = ""; }


/* ---------- Pulling a record and putting it back ---------- */
let current = -1;            // shelf index of the record that is out, -1 for none
let sleeve = null;           // its sleeve element
let landed = false;
let returning = null;        // a record on its way back, waiting for its vinyl to retract
let timers = [];

function later(delay, fn) { timers.push(setTimeout(fn, delay)); }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

/* Sleeve poses, measured from its resting place */
function poses(i) {
  const album = RECORDS[i], k = view.stageScale;
  const dx = (spineCentre(i) - view.stageX) / k;
  const dy = (LEDGE.foot - album.height / 2 - view.stageY) / k;
  return {
    spine: { transform: `translate(${dx}px, ${dy}px) rotate(${album.lean}deg) scale(${SPINE_W / SLEEVE / k}, ${album.height / SLEEVE / k})`, filter: "brightness(.7)" },
    middle: { transform: `translate(${dx * .55}px, ${dy * .38}px) rotate(0deg) scale(.25, .86)`, filter: "brightness(.88)" },
    open: { transform: "translate(0px, 0px) rotate(0deg) scale(1, 1)", filter: "brightness(1)" }
  };
}

function pull(i) {
  clearTimers();
  stopPlaying();
  landed = false;
  scene.classList.remove("is-landed");
  if (sleeve) { foldAway(sleeve, current); sleeve = null; }
  if (returning) { foldAway(returning.el, returning.i); returning = null; }
  spines.forEach(s => s.classList.remove("pulled"));

  current = i;
  bringIntoShelf(i);
  spines[i].classList.add("pulled");
  scene.classList.add("is-out");
  setToggle(true);

  const album = RECORDS[i];
  const el = document.createElement("button");
  el.type = "button";
  el.className = "sleeve";
  el.setAttribute("aria-label", "Put the record back");
  el.style.background = album.color;
  el.innerHTML = coverMarkup(album);
  el.addEventListener("click", putBack);
  $("stage").append(el);
  sleeve = el;

  const p = poses(i);
  el.animate([p.spine, p.middle, p.open], { duration: ms(820), easing: "cubic-bezier(.3, .7, .2, 1)", fill: "backwards" });
  later(ms(430), () => land(album));   // the vinyl starts sliding out while the sleeve is still settling
}

function land(album) {
  $("label").style.background = shade(album.color, isLight(album.color) ? -.1 : .14);
  $("infoArtist").textContent = album.artist;
  $("infoTitle").textContent = album.title;
  $("infoMeta").textContent = `${album.genre} · ${album.year}`;
  $("nowLine").textContent = `${album.title} · ${album.artist}`;
  $("nowTrack").textContent = album.genre;
  $("thumb").innerHTML = coverMarkup(album);
  fitTitle();
  landed = true;
  scene.classList.add("is-landed");
}

/* Folds a sleeve down into its spine from wherever it is now, then removes it */
function foldAway(el, i) {
  const from = getComputedStyle(el);
  const start = { transform: from.transform === "none" ? "translate(0px, 0px)" : from.transform, filter: "brightness(1)" };
  const p = poses(i);
  el.classList.add("leaving");
  el.animate([start, p.middle, p.spine], { duration: ms(520), easing: "cubic-bezier(.45, 0, .35, 1)", fill: "forwards" });
  setTimeout(() => el.remove(), ms(520));
}

function putBack() {
  if (current < 0) return;
  clearTimers();
  stopPlaying();
  const i = current, el = sleeve;
  const byKeyboard = document.activeElement === el && usingKeys();
  current = -1;
  sleeve = null;
  landed = false;
  scene.classList.remove("is-landed");            // the vinyl retracts and the text fades
  el.classList.add("leaving");
  setToggle(false);

  returning = { i, el };
  later(ms(220), () => { returning = null; foldAway(el, i); });
  later(ms(220 + 520), () => {
    spines[i].classList.remove("pulled");
    scene.classList.remove("is-out");             // the cover row returns
    if (byKeyboard) spines[i].focus();
  });
}

function setToggle(out) {
  $("viewWall").setAttribute("aria-pressed", String(!out));
  $("viewShelf").setAttribute("aria-pressed", String(out));
}

/* Previous / next go through the visible shelf and wrap around at its ends */
function step(direction) {
  if (current < 0) return;
  pull(shelfStart + (current - shelfStart + direction + view.count) % view.count);
}


/* ---------- Playback ---------- */
let playing = false;

function togglePlay() {
  if (current < 0 || !landed) return;
  playing ? stopPlaying() : startPlaying();
}

function startPlaying() {
  playing = true;
  scene.classList.add("is-playing");
  $("play").setAttribute("aria-label", "Pause");
  startGroove(RECORDS[current]);
}

function stopPlaying() {
  if (!playing) return;
  playing = false;
  scene.classList.remove("is-playing");
  $("play").setAttribute("aria-label", "Play");
  stopGroove();
}


/* ---------- Playback source ----------
   No songs are attached yet, so a record spins silently for one 30-second side, then the arm lifts.
   To connect a real player (Spotify, say), these two functions are the only ones to replace:
   start the track for `record` in the first, pause it in the second, and call stopPlaying() when it ends. */
const SIDE = 30000;
let side = 0;

function startGroove(record) {
  clearTimeout(side);
  side = setTimeout(stopPlaying, SIDE);
}

function stopGroove() { clearTimeout(side); }


/* ---------- Buttons and keys ---------- */
$("viewWall").addEventListener("click", putBack);
$("viewShelf").addEventListener("click", () => { if (current < 0) pull(RECORDS[focus].shelfIndex); });
$("disc").addEventListener("click", togglePlay);
$("play").addEventListener("click", togglePlay);
$("prev").addEventListener("click", () => step(-1));
$("next").addEventListener("click", () => step(1));

addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const out = current >= 0;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const d = e.key === "ArrowLeft" ? -1 : 1;
    e.preventDefault();
    const held = document.activeElement;
    if (out) {
      step(d);
      if (held.classList.contains("spine")) spines[current].focus();
    } else {
      setFocus(focus + d);
      if (held.classList.contains("cover")) covers[focus].focus();
    }
  } else if ((e.key === "c" || e.key === "C") && !e.repeat) {
    replayIntro();
  } else if (e.key === "Escape") {
    putBack();
  } else if (e.key === " " && out) {
    e.preventDefault();                            // with a record out, Space is always play / pause
    if (!e.repeat) togglePlay();
  }
});
addEventListener("keyup", e => { if (e.key === " " && current >= 0) e.preventDefault(); });


/* Entrance: the row slides in from the right the way a real carousel would: each cover grows as it
   passes the centre and shrinks as it leaves, then the row settles on the sixth with a little give. C replays. */
let slideRaf = 0;

function slideIn() {
  cancelAnimationFrame(slideRaf);
  const from = -7, to = focus, T0 = performance.now() + 200;
  const zeta = .82, w = 4.6, wd = w * Math.sqrt(1 - zeta * zeta);
  const place = f => covers.forEach((cover, n) => {
    const d = n - f, near = Math.max(0, 1 - Math.abs(d));
    cover.style.translate = `${d * COVER_STEP + Math.max(-1, Math.min(1, d)) * 22}px 0`;
    cover.style.scale = (1 + .38 * near).toFixed(3);
    cover.style.zIndex = near > .5 ? 1 : "";
  });
  covers.forEach(c => c.classList.remove("focused"));
  $("caption").style.opacity = 0;
  place(from);
  const tick = now => {
    const t = Math.max(0, now - T0) / 1000;
    // a damped spring from "from" to "to": fast at first, runs a little past, settles
    const e = Math.exp(-zeta * w * t) * (Math.cos(wd * t) + zeta / Math.sqrt(1 - zeta * zeta) * Math.sin(wd * t));
    const op = Math.min(1, t / .45);
    covers.forEach(c => { c.style.opacity = op; });
    if (t < 2.4) { place(to + (from - to) * e); slideRaf = requestAnimationFrame(tick); return; }
    covers.forEach(c => { c.style.scale = ""; c.style.zIndex = ""; c.style.opacity = ""; });
    setFocus(focus);
    $("caption").style.opacity = "";
    introAnims.push($("caption").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-out" }));
  };
  slideRaf = requestAnimationFrame(tick);
}

/* ---------- Intro: header and buttons surface, the cover row slides in. Press C to see it again. ---------- */
let introAnims = [];
function intro() {
  introAnims.forEach(a => a.cancel());
  introAnims = [];
  cancelAnimationFrame(slideRaf);
  covers.forEach(c => { c.style.scale = ""; c.style.zIndex = ""; c.style.opacity = ""; });
  $("caption").style.opacity = "";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const soft = "cubic-bezier(.4, 0, .4, 1)";
  // the covers' own slide between positions would fight the entrance, so it sits out until they settle
  covers.forEach(c => { c.style.transition = "none"; });
  clearTimeout(intro.t);
  intro.t = setTimeout(() => covers.forEach(c => { c.style.transition = ""; }), 2800);
  const rise = (el, delay) => introAnims.push(el.animate(
    [{ opacity: 0, translate: "0 -8px" }, { opacity: 1, translate: "0 0" }],
    { duration: 900, delay, easing: "cubic-bezier(.25, .6, .3, 1)", fill: "backwards" }));
  rise(document.querySelector("#wall .header"), 0);
  rise(document.querySelector("#wall .toggle"), 120);
  slideIn();
  introAnims.push($("hint").animate([{ opacity: 0 }, { opacity: 1 }],
    { duration: 700, delay: 1700, easing: "ease-out", fill: "backwards" }));
}

function replayIntro() {
  const wasOut = current >= 0;
  if (wasOut) putBack();
  setFocus(5);
  setTimeout(intro, wasOut ? 650 : 0);
}

/* ---------- Start ---------- */
layout();
new ResizeObserver(layout).observe(scene);
intro();