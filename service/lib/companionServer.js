'use strict';

var http = require('http');
var os = require('os');
var crypto = require('crypto');

var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode(len) {
  var bytes = crypto.randomBytes(len);
  var out = '';
  for (var i = 0; i < len; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function getLocalIps() {
  var ifaces = os.networkInterfaces();
  var ips = [];
  Object.keys(ifaces).forEach(function (name) {
    (ifaces[name] || []).forEach(function (info) {
      if (info && info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    });
  });
  return ips;
}

function companionHtml(code) {
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Notflix Remote</title>' +
    '<style>body{background:#0B0B0D;color:#F4F4F5;font-family:system-ui,sans-serif;margin:0;padding:20px;max-width:460px;margin:auto}' +
    'h1{color:#E50914;letter-spacing:2px;margin:0 0 8px;font-size:24px}p{color:#C4C4CC;font-size:14px;margin:0 0 18px}' +
    'input,button{width:100%;box-sizing:border-box;border-radius:6px;border:1px solid #26262C;font-size:16px;padding:12px;margin-bottom:10px}' +
    'input{background:#18181D;color:#F4F4F5}button{background:#E50914;color:#fff;border:none;font-weight:600;cursor:pointer}' +
    'button.sec{background:#24242D;color:#F4F4F5}.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:14px 0}' +
    '.status{color:#4CAF50;font-size:13px;min-height:18px;margin-bottom:8px}</style></head><body>' +
    '<h1>NOTFLIX</h1><p>Phone companion for your LG webOS TV. Code: <b>' + code + '</b></p>' +
    '<div class="status" id="st"></div>' +
    '<input id="q" placeholder="Search movies or shows..."><button onclick="sendSearch()">Send Search</button>' +
    '<div class="grid"><div></div><button class="sec" onclick="cmd(\'up\')">▲</button><div></div>' +
    '<button class="sec" onclick="cmd(\'left\')">◀</button><button onclick="cmd(\'ok\')">OK</button><button class="sec" onclick="cmd(\'right\')">▶</button>' +
    '<button class="sec" onclick="cmd(\'back\')">Back</button><button class="sec" onclick="cmd(\'down\')">▼</button><button class="sec" onclick="cmd(\'play_pause\')">⏯</button></div>' +
    '<hr style="border-color:#26262C;margin:18px 0">' +
    '<p>Optional Provider Keys / Addon URL (stored on TV only):</p>' +
    '<input id="addon" placeholder="Stremio addon manifest URL"><button class="sec" onclick="sendAddon()">Add Addon</button>' +
    '<input id="tmdb" placeholder="TMDB API Key"><button class="sec" onclick="sendKeys()">Save TMDB Key</button>' +
    '<script>var CODE=' + JSON.stringify(code) + ';' +
    'function post(p,b){return fetch(p,{method:"POST",headers:{"Content-Type":"application/json","X-Notflix-Code":CODE},body:JSON.stringify(b)}).then(r=>{document.getElementById("st").textContent=r.ok?"Sent!":"Error ("+r.status+")";});}' +
    'function sendSearch(){var q=document.getElementById("q").value.trim();if(q)post("/api/search",{query:q});}' +
    'function cmd(c){post("/api/remote",{action:c});}' +
    'function sendAddon(){var u=document.getElementById("addon").value.trim();if(u)post("/api/addon",{url:u});}' +
    'function sendKeys(){var t=document.getElementById("tmdb").value.trim();if(t)post("/api/keys",{tmdbApiKey:t});}' +
    '</script></body></html>';
}

function createCompanionController() {
  var server = null;
  var activePort = null;
  var pairingCode = null;
  var queue = [];

  function readJson(req, cb) {
    var data = '';
    req.on('data', function (chunk) {
      data += chunk;
      if (data.length > 64 * 1024) {
        req.destroy();
      }
    });
    req.on('end', function () {
      try {
        cb(null, JSON.parse(data || '{}'));
      } catch (e) {
        cb(e);
      }
    });
  }

  function authorized(req, urlObj) {
    var hdr = req.headers['x-notflix-code'] || '';
    var q = urlObj.searchParams.get('code') || urlObj.searchParams.get('t') || '';
    return (hdr === pairingCode || q === pairingCode);
  }

  function start(requestedPort) {
    return new Promise(function (resolve, reject) {
      if (server) {
        resolve({ port: activePort, code: pairingCode, ips: getLocalIps() });
        return;
      }
      var port = Number(requestedPort) || 8097;
      pairingCode = makeCode(6);
      queue = [];

      var srv = http.createServer(function (req, res) {
        var urlObj = new URL(req.url || '/', 'http://127.0.0.1');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Notflix-Code');
        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }
        if (urlObj.pathname === '/' || urlObj.pathname === '/remote') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(companionHtml(pairingCode));
          return;
        }
        if (urlObj.pathname === '/api/ping') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, app: 'notflix-webos' }));
          return;
        }
        if (!authorized(req, urlObj)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid pairing code' }));
          return;
        }
        if (req.method === 'POST' && ['/api/search', '/api/remote', '/api/addon', '/api/keys'].indexOf(urlObj.pathname) !== -1) {
          readJson(req, function (err, body) {
            if (err) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
              return;
            }
            queue.push({ type: urlObj.pathname.slice(5), payload: body, ts: Date.now() });
            if (queue.length > 100) queue.shift();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          });
          return;
        }
        res.writeHead(404);
        res.end('Not found');
      });

      var attempts = 0;
      function tryListen(p) {
        srv.once('error', function (err) {
          if (err && err.code === 'EADDRINUSE' && attempts < 10) {
            attempts++;
            tryListen(p + 1);
          } else {
            reject(err);
          }
        });
        srv.listen(p, '0.0.0.0', function () {
          server = srv;
          activePort = p;
          resolve({ port: activePort, code: pairingCode, ips: getLocalIps() });
        });
      }
      tryListen(port);
    });
  }

  function stop() {
    if (!server) return;
    try { server.close(); } catch (e) {}
    server = null;
    activePort = null;
    pairingCode = null;
    queue = [];
  }

  function poll() {
    var items = queue.slice();
    queue = [];
    return items;
  }

  return {
    start: start,
    stop: stop,
    poll: poll,
    getLocalIps: getLocalIps,
  };
}

module.exports = {
  createCompanionController: createCompanionController,
  getLocalIps: getLocalIps,
};
