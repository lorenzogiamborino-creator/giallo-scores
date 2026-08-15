/* Giallo Scores - logica frontend. Creado por Lorenzo Giamborino. */

const LEAGUES = [
  { id: "4406", name: "Liga Profesional" },
  { id: "4398", name: "Primera Nacional" },
  { id: "4358", name: "Copa Argentina" },
  { id: "4480", name: "Libertadores" },
  { id: "4485", name: "Sudamericana" },
  { id: "4328", name: "Premier League" },
  { id: "4335", name: "La Liga" },
  { id: "4332", name: "Serie A" },
  { id: "4331", name: "Bundesliga" },
  { id: "4344", name: "Primeira Liga" },
  { id: "4334", name: "Ligue 1" },
  { id: "4350", name: "Brasileirao" },
  { id: "4346", name: "Liga AUF" },
  { id: "4453", name: "Liga BetPlay" },
  { id: "4347", name: "Primera Chile" },
  { id: "4340", name: "Liga MX" },
  { id: "4346", name: "MLS", realId: "4346" },
];

const SEASON = "2026";
const state = {
  leagueId: "4406",
  tab: "fixture",
  round: null,      // ronda actual de fixture
  maxRound: null,
  minRound: 1,
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

async function api(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error("Error " + r.status);
  return r.json();
}

function esc(s) {
  return String(s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function badgeUrl(badge) {
  if (!badge) return "";
  return badge;
}

// ----- League bar -----
function renderLeagueBar() {
  const bar = $("#leaguebar");
  bar.innerHTML = "";
  LEAGUES.forEach((l) => {
    const b = el("button", null, esc(l.name));
    if (l.id === state.leagueId) b.classList.add("active");
    b.onclick = () => {
      state.leagueId = l.id;
      state.round = null;
      state.maxRound = null;
      renderLeagueBar();
      loadTab();
      loadSidebar();
    };
    bar.appendChild(b);
  });
}

// ----- Tabs -----
function setupTabs() {
  $$("#tabs button").forEach((b) => {
    b.onclick = () => {
      $$("#tabs button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      state.tab = b.dataset.tab;
      loadTab();
    };
  });
}

// ----- Loaders -----
async function loadTab() {
  const c = $("#main-content");
  c.innerHTML = `<div class="loader"><span class="spin"></span><div style="margin-top:8px">Cargando…</div></div>`;
  try {
    if (state.tab === "fixture") await renderFixture(c);
    else if (state.tab === "results") await renderResults(c);
    else if (state.tab === "standings") await renderStandings(c);
  } catch (e) {
    c.innerHTML = `<div class="empty">No se pudieron cargar los datos.<br><small>${esc(e.message)}</small></div>`;
  }
}

// ----- Fixture (proximos + por ronda) -----
async function renderFixture(c) {
  // Determinar ronda actual a partir de proximos eventos
  let next = await api(`/api/next?id=${state.leagueId}`);
  let nextEvents = (next && next.events) || [];
  const currentRound = nextEvents.length
    ? parseInt(nextEvents[0].intRound, 10) || 1 : 1;
  if (state.round == null) state.round = currentRound;
  if (state.maxRound == null) state.maxRound = currentRound;

  let rEvents = [];
  let upcoming = false;
  if (state.round >= currentRound) {
    // Ronda actual o futura: mostrar proximos partidos (los ya jugados de esta
    // ronda aparecen en resultados; aqui mostramos los que vienen).
    rEvents = nextEvents;
    upcoming = true;
    if (state.round > currentRound) {
      // No hay datos de rondas futuras; limitar.
      state.round = currentRound;
      rEvents = nextEvents;
    }
  } else {
    // Ronda pasada: usar endpoint de round.
    const round = await api(`/api/round?id=${state.leagueId}&r=${state.round}&s=${SEASON}`);
    rEvents = (round && round.events) || [];
  }

  if (rEvents.length === 0) {
    c.innerHTML = `<div class="empty">No hay fixture disponible para esta liga.</div>`;
    return;
  }

  const panel = el("div", "panel");
  const title = el("h2");
  title.innerHTML = `Fixture · Fecha ${state.round}
    <span class="round-nav">
      <button id="rprev">‹</button>
      <button id="rnext">›</button>
    </span>`;
  panel.appendChild(title);

  const list = el("div");
  list.innerHTML = renderMatchList(rEvents, true);
  panel.appendChild(list);
  c.innerHTML = "";
  c.appendChild(panel);

  $("#rprev").onclick = () => { if (state.round > state.minRound) { state.round--; loadTab(); } };
  $("#rnext").onclick = () => { if (state.round < state.maxRound) { state.round++; loadTab(); } };

  bindMatchClicks(list);
}

// ----- Resultados (partidos pasados) -----
async function renderResults(c) {
  const past = await api(`/api/past?id=${state.leagueId}`);
  const events = (past && past.events) || [];
  if (events.length === 0) {
    c.innerHTML = `<div class="empty">No hay resultados recientes.</div>`;
    return;
  }
  const panel = el("div", "panel");
  panel.appendChild(el("h2", null, "Resultados recientes"));
  const list = el("div");
  list.innerHTML = renderMatchList(events, false);
  panel.appendChild(list);
  c.innerHTML = "";
  c.appendChild(panel);
  bindMatchClicks(list);
}

// ----- Standings -----
async function renderStandings(c) {
  const data = await api(`/api/standings?id=${state.leagueId}&s=${SEASON}`);
  const table = (data && data.table) || [];
  if (table.length === 0) {
    c.innerHTML = `<div class="empty">No hay tabla de posiciones disponible.</div>`;
    return;
  }
  // Agrupar por strGroup
  const groups = {};
  table.forEach((r) => {
    const g = r.strGroup || "General";
    (groups[g] = groups[g] || []).push(r);
  });
  const groupKeys = Object.keys(groups);

  c.innerHTML = "";
  groupKeys.forEach((g) => {
    const panel = el("div", "panel");
    panel.style.marginBottom = "14px";
    panel.appendChild(el("h2", null, `Posiciones · ${esc(g)}`));
    const rows = groups[g].sort((a, b) => parseInt(b.intPoints) - parseInt(a.intPoints)
      || parseInt(b.intGoalDifference) - parseInt(a.intGoalDifference));
    let html = `<table class="standings"><thead><tr>
      <th>#</th><th class="team-cell">Equipo</th><th>Pts</th><th>J</th>
      <th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>Dif</th><th>Últimas</th>
    </tr></thead><tbody>`;
    rows.forEach((r, i) => {
      const form = (r.strForm || "").split("").map((f) =>
        `<span class="${f}">${f}</span>`).join("");
      html += `<tr>
        <td class="pos">${i + 1}</td>
        <td class="team-cell"><img class="badge" src="${esc(r.strBadge)}" onerror="this.style.display='none'">${esc(r.strTeam)}</td>
        <td class="pts">${esc(r.intPoints)}</td>
        <td>${esc(r.intPlayed)}</td>
        <td>${esc(r.intWin)}</td>
        <td>${esc(r.intDraw)}</td>
        <td>${esc(r.intLoss)}</td>
        <td>${esc(r.intGoalsFor)}</td>
        <td>${esc(r.intGoalsAgainst)}</td>
        <td>${esc(r.intGoalDifference)}</td>
        <td class="form">${form}</td>
      </tr>`;
    });
    html += `</tbody></table>`;
    panel.appendChild(el("div", null, html));
    c.appendChild(panel);
  });
}

// ----- Render match list -----
function renderMatchList(events, showTime) {
  if (!events || events.length === 0)
    return `<div class="empty">Sin partidos.</div>`;
  let html = "";
  let lastDate = "";
  events.forEach((e) => {
    const date = e.dateEvent || "";
    if (date && date !== lastDate) {
      html += `<div class="date-sep">${formatDate(date)}</div>`;
      lastDate = date;
    }
    const homeScore = e.intHomeScore != null ? e.intHomeScore : "";
    const awayScore = e.intAwayScore != null ? e.intAwayScore : "";
    const played = homeScore !== "";
    const time = e.strTime ? formatTime(e.strTime) : "";
    const isLive = e.strStatus && /in play|live|1h|2h|ht/i.test(e.strStatus);
    html += `<div class="match" data-id="${esc(e.idEvent)}" data-home="${esc(e.idHomeTeam)}" data-away="${esc(e.idAwayTeam)}">
      <div class="team">
        <img class="badge" src="${esc(e.strHomeTeamBadge || "")}" onerror="this.style.display='none'">
        <span class="name">${esc(e.strHomeTeam)}</span>
      </div>
      <div class="${played ? "score" : "vs"}">
        ${played ? `${homeScore} - ${awayScore}` : (showTime ? time : "")}
        ${isLive ? '<span class="live-dot"></span>' : ""}
      </div>
      <div class="team right">
        <span class="name">${esc(e.strAwayTeam)}</span>
        <img class="badge" src="${esc(e.strAwayTeamBadge || "")}" onerror="this.style.display='none'">
      </div>
    </div>`;
  });
  return html;
}

// ----- Sidebar: hoy y proximos -----
async function loadSidebar() {
  const todayBox = $("#today-list");
  const nextBox = $("#next-list");
  todayBox.innerHTML = `<div class="loader"><span class="spin"></span></div>`;
  nextBox.innerHTML = `<div class="loader"><span class="spin"></span></div>`;
  try {
    const next = await api(`/api/next?id=${state.leagueId}`);
    const events = (next && next.events) || [];
    const todayStr = new Date().toISOString().slice(0, 10);
    const today = events.filter((e) => e.dateEvent === todayStr);
    const upcoming = events.filter((e) => e.dateEvent !== todayStr).slice(0, 8);

    todayBox.innerHTML = today.length
      ? renderMiniList(today)
      : `<div class="empty">No hay partidos hoy.</div>`;
    nextBox.innerHTML = upcoming.length
      ? renderMiniList(upcoming)
      : `<div class="empty">Sin próximos partidos.</div>`;
  } catch (e) {
    todayBox.innerHTML = `<div class="empty">Error al cargar.</div>`;
    nextBox.innerHTML = `<div class="empty">Error al cargar.</div>`;
  }
}

function renderMiniList(events) {
  let html = "";
  events.forEach((e) => {
    const played = e.intHomeScore != null;
    const time = e.strTime ? formatTime(e.strTime) : "";
    html += `<div class="match" data-id="${esc(e.idEvent)}" data-home="${esc(e.idHomeTeam)}" data-away="${esc(e.idAwayTeam)}">
      <div class="team"><span class="name">${esc(e.strHomeTeam)}</span></div>
      <div class="${played ? "score" : "vs"}">${played ? `${e.intHomeScore}-${e.intAwayScore}` : time}</div>
      <div class="team right"><span class="name">${esc(e.strAwayTeam)}</span></div>
    </div>`;
  });
  return html;
}

// ----- Match click -> team modal -----
function bindMatchClicks(container) {
  $$(".match", container).forEach((m) => {
    m.addEventListener("click", () => {
      const home = m.dataset.home;
      const away = m.dataset.away;
      if (home) openTeamModal(home);
    });
  });
  // sidebar
  $$(".day-list .match").forEach((m) => {
    if (!m._bound) {
      m._bound = true;
      m.addEventListener("click", () => {
        const home = m.dataset.home;
        if (home) openTeamModal(home);
      });
    }
  });
}

async function openTeamModal(teamId) {
  const modal = $("#team-modal");
  const box = $("#team-modal-box");
  modal.classList.add("open");
  box.innerHTML = `<h2>Cargando equipo… <button class="close" onclick="document.getElementById('team-modal').classList.remove('open')">✕</button></h2><div class="loader"><span class="spin"></span></div>`;
  try {
    const data = await api(`/api/team?id=${teamId}`);
    const team = (data.info && data.info.teams && data.info.teams[0]) || {};
    const last = (data.last && data.last.results) || [];
    const next = (data.next && data.next.events) || [];
    let html = `<h2 style="display:flex;align-items:center;gap:8px">
      <img class="badge" src="${esc(team.strBadge)}" style="width:24px;height:24px" onerror="this.style.display='none'">
      ${esc(team.strTeam)}
      <button class="close" style="margin-left:auto" onclick="document.getElementById('team-modal').classList.remove('open')">✕</button>
    </h2>`;
    html += `<div style="padding:8px 12px;color:var(--muted);font-size:12px">${esc(team.strStadiumLocation || team.strCountry || "")}</div>`;

    html += `<h2 style="border-top:1px solid var(--border)">Últimos resultados</h2>`;
    html += last.length ? renderMatchList(last.slice(0, 6), false) : `<div class="empty">Sin datos.</div>`;

    html += `<h2 style="border-top:1px solid var(--border)">Próximos partidos</h2>`;
    html += next.length ? renderMatchList(next.slice(0, 6), true) : `<div class="empty">Sin datos.</div>`;

    box.innerHTML = html;
    bindMatchClicks(box);
  } catch (e) {
    box.innerHTML = `<div class="empty">Error al cargar el equipo.</div>`;
  }
}

$("#team-modal").addEventListener("click", (e) => {
  if (e.target.id === "team-modal") e.target.classList.remove("open");
});

// ----- Helpers -----
function formatDate(d) {
  try {
    const dt = new Date(d + "T00:00:00");
    const days = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    return `${days[dt.getDay()]} ${dt.getDate().toString().padStart(2, "0")}/${(dt.getMonth() + 1).toString().padStart(2, "0")}`;
  } catch { return d; }
}
function formatTime(t) {
  if (!t) return "";
  const parts = t.split(":");
  return `${parts[0]}:${parts[1]}`;
}

// ----- Init -----
renderLeagueBar();
setupTabs();
loadTab();
loadSidebar();
