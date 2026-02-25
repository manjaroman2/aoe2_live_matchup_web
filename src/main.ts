import { WsClient } from "./ws.ts";
import type { WsStatus, WsMessage } from "./ws.ts";

const WS_URL = "wss://aoe2recs.com/dashboard/api/";

// --- DOM refs ---
const playerNameInput    = document.getElementById("player-name")       as HTMLInputElement;
const btnSearch          = document.getElementById("btn-search")         as HTMLButtonElement;
const btnSearchNew       = document.getElementById("btn-search-new")     as HTMLButtonElement;
const wsStatusEl         = document.getElementById("ws-status")          as HTMLSpanElement;
const matchPlaceholder   = document.getElementById("match-placeholder")  as HTMLDivElement;
const placeholderTextEl  = document.getElementById("placeholder-text")   as HTMLSpanElement;
const matchInfo          = document.getElementById("match-info")          as HTMLDivElement;
const matchMapEl         = document.getElementById("match-map")           as HTMLSpanElement;
const matchLeaderboardEl = document.getElementById("match-leaderboard")   as HTMLSpanElement;
const matchFormatEl      = document.getElementById("match-format")        as HTMLSpanElement;
const matchServerEl      = document.getElementById("match-server")        as HTMLSpanElement;
const matchStartedEl     = document.getElementById("match-started")       as HTMLSpanElement;
const btnWatchLive       = document.getElementById("btn-watch-live")      as HTMLAnchorElement;
const playersGridEl      = document.getElementById("players-grid")        as HTMLDivElement;
const searchResultsEl    = document.getElementById("search-results")      as HTMLDivElement;
const searchControlsEl   = document.getElementById("search-controls")     as HTMLDivElement;
const playerLockedEl     = document.getElementById("player-locked")       as HTMLDivElement;
const lockedPlayerNameEl = document.getElementById("locked-player-name")  as HTMLSpanElement;
const lockedPlayerIdEl   = document.getElementById("locked-player-id")    as HTMLSpanElement;
const techtreePanel      = document.getElementById("techtree-panel")      as HTMLDivElement;
const techtreeIframe     = document.getElementById("techtree-iframe")     as HTMLIFrameElement;
const techtreeCivLabel   = document.getElementById("techtree-civ-label")  as HTMLSpanElement;
const btnTechtreeClose   = document.getElementById("btn-techtree-close")  as HTMLButtonElement;

// --- Core ---
const client = new WsClient();
let lockedProfileId: number | null = null;

// --- Status display ---
function applyStatus(status: WsStatus): void {
  wsStatusEl.textContent = status.charAt(0).toUpperCase() + status.slice(1);
  wsStatusEl.className = `status ${status}`;

  btnSearch.disabled = status !== "connected";
}

let activeCiv: string | null = null;
const matchDisplayEl = document.getElementById("match-display") as HTMLElement;

function hideTechtree(): void {
  techtreePanel.hidden = true;
  techtreeIframe.src = "about:blank";
  document.querySelector(".player-civ.active")?.classList.remove("active");
  matchDisplayEl.classList.remove("has-techtree");
  activeCiv = null;
}

function showTechtree(civName: string): void {
  document.querySelector(".player-civ.active")?.classList.remove("active");
  document.querySelectorAll(".player-civ[data-civ]").forEach(el => {
    if ((el as HTMLElement).dataset.civ === civName) {
      el.classList.add("active");
    }
  });
  activeCiv = civName;
  techtreeCivLabel.textContent = `${civName} Tech Tree`;
  techtreeIframe.src = `/aoe2techtree/embed.html#${civName}`;
  techtreePanel.hidden = false;
  matchDisplayEl.classList.add("has-techtree");
}

function toggleTechtree(civName: string): void {
  if (activeCiv === civName) {
    hideTechtree();
  } else {
    showTechtree(civName);
  }
}

function showSearchControls(): void {
  lockedProfileId = null;
  hideTechtree();
  playerLockedEl.hidden = true;
  searchControlsEl.hidden = false;
  playerNameInput.focus();
}

function lockPlayer(name: string, id: number, flag: string): void {
  lockedPlayerNameEl.textContent = `${flag}${name}`;
  lockedPlayerIdEl.textContent = `#${id}`;
  searchControlsEl.hidden = true;
  playerLockedEl.hidden = false;
}

function searchPlayer(): void {
  const name = playerNameInput.value.trim();
  if (!name) return;
  setBusy(true);
  client.send(JSON.stringify({ profile_search: name }));
}

interface ProfileSearchResult {
  id: number;
  name: string;
  country_code: string;
  verified: boolean;
  warning: string | null;
  suspicious: boolean;
  supporter: string | null;
  last_match: number;
}

interface LivePlayer {
  id: number;
  name: string | undefined;
  platform: string;
  number: number;
  rating: number;
  rating_1v1: number;
  rating_tg: number;
  country: string;
  civilization: string | undefined;
  color: number;
  color_hex: string;
  team: number;
}

interface LiveMatch {
  id: number;
  status: string;
  game: string;
  rms: string;
  ranked: boolean;
  link: string;
  server: string;
  diplomacy: string;
  leaderboard: string;
  started: number;
  players: LivePlayer[];
}

function countryFlag(code: string): string {
  return [...code.toUpperCase()].map(c => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)).join("");
}

function formatElapsed(startedUnix: number): string {
  const minutes = Math.floor((Date.now() / 1000 - startedUnix) / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h ago` : `${h}h ${m}m ago`;
}

let matchTimerInterval: ReturnType<typeof setInterval> | null = null;

function makePlayerCard(p: LivePlayer, autoShowTechtree: boolean): HTMLDivElement {
  const card = document.createElement("div");
  card.className = "player-card";
  card.style.setProperty("--player-color", p.color_hex);
  const isAI = p.name == null;
  const nameText = isAI ? "AI" : p.name;
  const links = isAI ? "" : `
      <span class="player-links">
        <a href="https://aoe2insights.com/user/${p.id}/" target="_blank" class="player-link" title="aoe2insights">
          <img src="https://aoe2insights.com/static/images/favicon/favicon.453dabc9f664.svg" alt="aoe2insights" class="site-favicon">
        </a>
        <a href="https://aoe2recs.com/profile/${p.id}" target="_blank" class="player-link" title="aoe2recs">
          <img src="https://www.google.com/s2/favicons?domain=aoe2recs.com&sz=32" alt="aoe2recs" class="site-favicon">
        </a>
      </span>`;
  const civName = p.civilization ?? "undefined (aoe2recs bug)";
  const clickable = !!p.civilization;
  card.innerHTML = `
    <div class="player-color-bar"></div>
    <div class="player-name">
      <span class="player-name-text">${nameText}${isAI ? "" : ` <span class="player-elo">(${p.rating_1v1 ?? p.rating})</span>`}</span>${links}
    </div>
    <div class="player-civ${clickable ? " clickable" : ""}"${clickable ? ` data-civ="${p.civilization}"` : ""}>${civName}</div>
  `;
  if (clickable) {
    const civEl = card.querySelector(".player-civ") as HTMLDivElement;
    civEl.addEventListener("click", () => toggleTechtree(p.civilization!));
    if (autoShowTechtree) {
      // Auto-open after render (deferred so DOM is ready)
      queueMicrotask(() => showTechtree(p.civilization!));
    }
  }
  return card;
}

function renderMatch(live: LiveMatch): void {
  setBusy(false);
  hideTechtree();
  matchMapEl.textContent = live.rms;
  matchLeaderboardEl.textContent = live.leaderboard || "";
  matchServerEl.textContent = live.server;

  btnWatchLive.href = live.link;

  if (matchTimerInterval !== null) clearInterval(matchTimerInterval);
  matchStartedEl.textContent = formatElapsed(live.started);
  matchTimerInterval = setInterval(() => {
    matchStartedEl.textContent = formatElapsed(live.started);
  }, 60_000);

  // Group players by team, sorted by team number
  const teamMap = new Map<number, LivePlayer[]>();
  for (const p of live.players) {
    const t = p.team ?? -1;
    if (!teamMap.has(t)) teamMap.set(t, []);
    teamMap.get(t)!.push(p);
  }
  const teams = [...teamMap.entries()].sort(([a], [b]) => a - b);
  matchFormatEl.textContent = teams.length > 1
    ? teams.map(([, players]) => players.length).join("v")
    : "";

  playersGridEl.innerHTML = "";

  const is1v1 = live.players.length === 2 && !!lockedProfileId;

  if (teams.length <= 1) {
    // Single/no team: flat list
    for (const p of live.players) {
      playersGridEl.appendChild(makePlayerCard(p, is1v1 && p.id !== lockedProfileId));
    }
  } else {
    // Multiple teams: columns separated by VS
    teams.forEach(([, players], idx) => {
      if (idx > 0) {
        const vs = document.createElement("div");
        vs.className = "team-vs";
        vs.textContent = "VS";
        playersGridEl.appendChild(vs);
      }
      const col = document.createElement("div");
      col.className = "team-column";
      for (const p of players) {
        col.appendChild(makePlayerCard(p, is1v1 && p.id !== lockedProfileId));
      }
      playersGridEl.appendChild(col);
    });
  }

  matchPlaceholder.hidden = true;
  matchInfo.hidden = false;
}

function renderSearchResults(results: ProfileSearchResult[]): void {
  setBusy(false);
  searchResultsEl.innerHTML = "";

  if (results.length === 0) {
    placeholderTextEl.textContent = "No players found for that name.";
    matchPlaceholder.hidden = false;
    searchResultsEl.hidden = true;
    return;
  }

  for (const r of results) {
    const row = document.createElement("button");
    row.className = "search-result-row";
    const flag = r.country_code ? countryFlag(r.country_code) : "";
    const verified = r.verified ? '<span class="verified-badge" title="Verified">✓</span>' : "";
    const lastMatch = r.last_match ? formatElapsed(r.last_match) : "";
    row.innerHTML = `
      <span class="sr-flag">${flag}</span>
      <span class="sr-name-block">
        <span class="sr-name">${r.name}${verified}</span>
        <span class="sr-id">#${r.id}</span>
      </span>
      <span class="sr-last-match">${lastMatch}</span>
    `;
    row.addEventListener("click", () => {
      searchResultsEl.hidden = true;
      placeholderTextEl.textContent = "";
      matchPlaceholder.hidden = false;
      const flagStr = r.country_code ? countryFlag(r.country_code) + " " : "";
      lockedProfileId = r.id;
      lockPlayer(r.name, r.id, flagStr);
      setBusy(true);
      client.send(JSON.stringify({ profile_id: r.id }));
    });
    searchResultsEl.appendChild(row);
  }

  matchPlaceholder.hidden = true;
  matchInfo.hidden = true;
  searchResultsEl.hidden = false;
}

function onMsgIn(msg: WsMessage) {
  const data = JSON.parse(msg.data);
  if (data.cls === 13 && data.data.live) {
    searchResultsEl.hidden = true;
    renderMatch(data.data.live as LiveMatch);
  } else if (data.cls === 29) {
    renderSearchResults(data.data as ProfileSearchResult[]);
  }
}

client.on("status", applyStatus);
client.on("message", (msg) => {
  if (msg.direction === "in") onMsgIn(msg);
});

// --- Controls ---
btnSearch.addEventListener("click", searchPlayer);
playerNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") searchPlayer();
});
btnSearchNew.addEventListener("click", showSearchControls);
btnTechtreeClose.addEventListener("click", hideTechtree);

// --- Condor banner ---
interface FrameMeta {
  x: number; y: number;
  w: number; h: number;
  cx: number; cy: number;
}

interface SpriteMeta {
  size: [number, number];
  subtex_metadata: FrameMeta[];
}

interface SpriteSheet {
  meta: SpriteMeta;
  img: HTMLImageElement;
}

async function loadSprite(base: string): Promise<SpriteSheet> {
  const [meta, img] = await Promise.all([
    fetch(`${base}.json`).then(r => r.json() as Promise<SpriteMeta>),
    new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = `${base}.png`;
    }),
  ]);
  return { meta, img };
}

let setBusy: (busy: boolean) => void = () => {};

function framesForDir(sheet: SpriteSheet, dir: number): FrameMeta[] {
  const all = sheet.meta.subtex_metadata;
  const perDir = Math.floor(all.length / 16);
  return all.slice(dir * perDir, (dir + 1) * perDir);
}

function computeBounds(sheets: SpriteSheet[], scale: number) {
  let maxLeft = 0, maxRight = 0, maxTop = 0, maxBottom = 0;
  for (const sheet of sheets)
    for (const f of sheet.meta.subtex_metadata) {
      maxLeft   = Math.max(maxLeft,   f.cx);
      maxRight  = Math.max(maxRight,  f.w - f.cx);
      maxTop    = Math.max(maxTop,    f.cy);
      maxBottom = Math.max(maxBottom, f.h - f.cy);
    }
  return {
    cw: (maxLeft + maxRight) * scale,
    ch: (maxTop + maxBottom) * scale,
    ox: maxLeft * scale,
    oy: maxTop * scale,
  };
}

(async function init() {
  const SCALE = 1.5;
  const DIR = 3;
  const [idleSheet, walkSheet] = await Promise.all([
    loadSprite("/sprites/a_monkeyboy_idleA_x1"),
    loadSprite("/sprites/a_monkeyboy_walkA_x1"),
  ]);
  const b = computeBounds([idleSheet, walkSheet], SCALE);

  // --- Header banner ---
  {
    const canvas = document.getElementById("condor-banner") as HTMLCanvasElement;
    canvas.width = b.cw;
    canvas.height = b.ch;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;

    let currentSheet = idleSheet;
    let frames = framesForDir(currentSheet, DIR);
    let fi = 0, last = 0;

    setBusy = (busy: boolean) => {
      const next = busy ? walkSheet : idleSheet;
      if (next === currentSheet) return;
      currentSheet = next;
      frames = framesForDir(currentSheet, DIR);
      fi = 0;
    };

    function tick(t: number) {
      if (t - last >= 1000 / 60) {
        last = t;
        const f = frames[fi]!;
        ctx.clearRect(0, 0, b.cw, b.ch);
        ctx.drawImage(currentSheet.img, f.x, f.y, f.w, f.h,
          b.ox - f.cx * SCALE, b.oy - f.cy * SCALE,
          f.w * SCALE, f.h * SCALE);
        fi = (fi + 1) % frames.length;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // --- Monkey parade (shown while match-placeholder is visible) ---
  {
    const canvas = document.getElementById("monkey-parade") as HTMLCanvasElement;
    const frames = framesForDir(walkSheet, DIR);
    const N = 14;

    let paradeW = matchPlaceholder.parentElement!.clientWidth;
    canvas.width = paradeW;
    canvas.height = b.ch;

    const monkeys = Array.from({ length: N }, (_, i) => ({
      x: (paradeW / N) * i,
      speed: 3.5 + Math.random() * 2.5,
      fi: Math.floor((frames.length / N) * i),
    }));

    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    let last = 0;

    window.addEventListener("resize", () => {
      paradeW = matchPlaceholder.parentElement!.clientWidth;
      canvas.width = paradeW;
    });

    function tick(t: number) {
      if (!matchPlaceholder.hidden && t - last >= 1000 / 24) {
        last = t;
        ctx.clearRect(0, 0, paradeW, b.ch);
        for (const m of monkeys) {
          const f = frames[m.fi]!;
          ctx.drawImage(walkSheet.img, f.x, f.y, f.w, f.h,
            m.x - f.cx * SCALE, b.oy - f.cy * SCALE,
            f.w * SCALE, f.h * SCALE);
          m.fi = (m.fi + 1) % frames.length;
          m.x += m.speed;
          if (m.x > paradeW + b.cw) m.x = -b.cw;
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
})();

// --- Auto-connect on page load ---
client.connect(WS_URL);
