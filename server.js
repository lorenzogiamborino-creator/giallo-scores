// Giallo Scores - servidor Express
// Actúa como proxy/caché hacia TheSportsDB para evitar CORS y limitar llamadas.
// Creado por Lorenzo Giamborino.

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 12000;
const API_BASE = "https://www.thesportsdb.com/api/v1/json/3";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
};

// Cache en memoria (TTL 5 minutos). TheSportsDB pide no saturar sus servidores.
const cache = new Map();
const TTL = 5 * 60 * 1000;

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const cached = cache.get(url);
    if (cached && Date.now() - cached.t < TTL) {
      return resolve(cached.data);
    }
    const client = url.startsWith("https") ? https : http;
    client
      .get(url, (res) => {
        let body = "";
        res.on("data", (c) => (body += c));
        res.on("end", () => {
          try {
            const data = JSON.parse(body);
            cache.set(url, { t: Date.now(), data });
            resolve(data);
          } catch (e) {
            reject(e);
          }
        });
      })
      .on("error", reject);
  });
}

function sendJson(res, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}

function sendError(res, code, msg) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: msg }));
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (urlPath === "/") urlPath = "/index.html";
  const filePath = path.join(__dirname, "public", urlPath);
  if (!filePath.startsWith(path.join(__dirname, "public"))) {
    return sendError(res, 403, "Prohibido");
  }
  fs.readFile(filePath, (err, data) => {
    if (err) return sendError(res, 404, "No encontrado");
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
}

// Lista de ligas destacadas, mapeadas al nombre y color de bandera de TheSportsDB.
// El id corresponde al idLeague de TheSportsDB.
const LEAGUES = [
  { id: "4406", name: "Liga Profesional", country: "Argentina", flag: "ar" },
  { id: "4398", name: "Primera Nacional", country: "Argentina", flag: "ar" },
  { id: "4358", name: "Copa Argentina", country: "Argentina", flag: "ar" },
  { id: "4480", name: "Libertadores", country: "Sudamerica", flag: "lib" },
  { id: "4485", name: "Sudamericana", country: "Sudamerica", flag: "sud" },
  { id: "4480", name: "Champions League", country: "Europa", flag: "eu", realId: "4480" },
  { id: "4328", name: "Premier League", country: "Inglaterra", flag: "gb" },
  { id: "4335", name: "La Liga", country: "Espana", flag: "es" },
  { id: "4332", name: "Serie A", country: "Italia", flag: "it" },
  { id: "4331", name: "Bundesliga", country: "Alemania", flag: "de" },
  { id: "4344", name: "Primeira Liga", country: "Portugal", flag: "pt" },
  { id: "4334", name: "Ligue 1", country: "Francia", flag: "fr" },
  { id: "4350", name: "Brasileirao", country: "Brasil", flag: "br" },
  { id: "4346", name: "Liga AUF", country: "Uruguay", flag: "uy" },
  { id: "4453", name: "Liga BetPlay", country: "Colombia", flag: "co" },
  { id: "4347", name: "Primera Chile", country: "Chile", flag: "cl" },
  { id: "4340", name: "Liga MX", country: "Mexico", flag: "mx" },
  { id: "4346", name: "MLS", country: "EEUU", flag: "us", realId: "4346" },
];

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, "http://x");
  // Habilitar CORS para desarrollo.
  res.setHeader("Access-Control-Allow-Origin", "*");

  try {
    if (pathname === "/api/leagues") {
      return sendJson(res, LEAGUES);
    }

    // Estadísticas / tabla de posiciones: /api/standings?id=4406&s=2026
    if (pathname === "/api/standings") {
      const id = searchParams.get("id");
      const s = searchParams.get("s") || "2026";
      if (!id) return sendError(res, 400, "Falta id de liga");
      const data = await fetchJson(`${API_BASE}/lookuptable.php?l=${id}&s=${s}`);
      return sendJson(res, data);
    }

    // Próximos partidos de una liga: /api/next?id=4406
    if (pathname === "/api/next") {
      const id = searchParams.get("id");
      if (!id) return sendError(res, 400, "Falta id de liga");
      const data = await fetchJson(`${API_BASE}/eventsnextleague.php?id=${id}`);
      return sendJson(res, data);
    }

    // Partidos pasados: /api/past?id=4406
    if (pathname === "/api/past") {
      const id = searchParams.get("id");
      if (!id) return sendError(res, 400, "Falta id de liga");
      const data = await fetchJson(`${API_BASE}/eventspastleague.php?id=${id}`);
      return sendJson(res, data);
    }

    // Partidos de una fecha (round): /api/round?id=4406&r=5&s=2026
    if (pathname === "/api/round") {
      const id = searchParams.get("id");
      const r = searchParams.get("r");
      const s = searchParams.get("s") || "2026";
      if (!id || !r) return sendError(res, 400, "Falta id o ronda");
      const data = await fetchJson(`${API_BASE}/eventsround.php?id=${id}&r=${r}&s=${s}`);
      return sendJson(res, data);
    }

    // Detalle de un equipo (últimos resultados + próximos): /api/team?id=135160
    if (pathname === "/api/team") {
      const id = searchParams.get("id");
      if (!id) return sendError(res, 400, "Falta id de equipo");
      const [last, next, info] = await Promise.all([
        fetchJson(`${API_BASE}/eventslast.php?id=${id}`),
        fetchJson(`${API_BASE}/eventsnext.php?id=${id}`),
        fetchJson(`${API_BASE}/lookupteam.php?id=${id}`),
      ]);
      return sendJson(res, { last, next, info });
    }

    // Temporadas disponibles: /api/seasons?id=4406
    if (pathname === "/api/seasons") {
      const id = searchParams.get("id");
      if (!id) return sendError(res, 400, "Falta id de liga");
      const data = await fetchJson(`${API_BASE}/search_all_seasons.php?id=${id}`);
      return sendJson(res, data);
    }

    return serveStatic(req, res);
  } catch (e) {
    console.error("Error en", pathname, e.message);
    return sendError(res, 500, "Error interno del servidor");
  }
});

server.listen(PORT, () => {
  console.log(`Giallo Scores corriendo en http://localhost:${PORT}`);
  console.log(`Creado por Lorenzo Giamborino`);
});
