"use strict";
/*
 * shein-sync — integración directa con SHEIN Open Platform para Moreka (Bsale manda).
 *
 * ETAPA 1 (esqueleto): solo health check y rutas de autorización en stub.
 * Sin dependencias externas (Node >= 18, usa fetch global).
 * Credenciales en el .env junto a este archivo (nunca en el repo).
 *
 * Endpoints internos (solo escucha en 127.0.0.1:3140):
 *   GET /health            -> estado del servicio y si ya hay credenciales
 *   GET /auth/callback   -> (stub) recibirá el tempToken tras la autorización de la tienda
 *   POST /webhooks       -> (stub) recibirá eventos de Shein
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

// --- Carga simple de .env (sin dependencias) ---
(function loadEnv() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i < 0) continue;
      const k = t.slice(0, i).trim();
      const v = t.slice(i + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  } catch (_) {
    /* sin .env: arranca igual, reportando «sin credenciales» */
  }
})();

const REQUIRED = ["SHEIN_APP_ID", "SHEIN_APP_SECRET", "SHEIN_OPEN_KEY_ID", "SHEIN_SECRET_KEY"];
const CFG = {
  host: process.env.HOST || "127.0.0.1",
  port: parseInt(process.env.PORT || "3140", 10),
};

const hasCredentials = () => REQUIRED.every((k) => (process.env[k] || "").trim().length > 0);
const missingCredentials = () => REQUIRED.filter((k) => !(process.env[k] || "").trim());

function send(res, code, obj) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const ts = new Date().toISOString();

  if (req.method === "GET" && url.pathname === "/health") {
    return send(res, 200, {
      service: "shein-sync",
      status: "ok",
      stage: "esqueleto-etapa-1",
      credentials: hasCredentials() ? "configuradas" : "sin credenciales",
      missing: missingCredentials(),
      port: CFG.port,
      time: ts,
    });
  }

  if (req.method === "GET" && url.pathname === "/auth/callback") {
    // Etapa 2: intercambiar el tempToken por openKeyId/secretKey de la tienda
    // (llaves permanentes) y guardarlas en el .env del servidor.
    console.log(`[shein-sync] /auth/callback alcanzado (stub) ${ts}`);
    return send(res, 501, { error: "pendiente", detail: "Intercambio de tempToken aun no implementado: faltan credenciales de la app (Open Platform)." });
  }

  if (req.method === "POST" && url.pathname === "/webhooks") {
    // Etapa 2: procesar notificaciones de Shein (pedidos, revision de productos, etc.).
    console.log(`[shein-sync] /webhooks alcanzado (stub) ${ts}`);
    return send(res, 501, { error: "pendiente", detail: "Webhooks aun no implementados." });
  }


  return send(res, 404, { error: "not_found", path: url.pathname });
});

server.listen(CFG.port, CFG.host, () => {
  console.log(`[shein-sync] escuchando en http://${CFG.host}:${CFG.port} (credenciales: ${hasCredentials() ? "configuradas" : "sin credenciales"})`);
});
