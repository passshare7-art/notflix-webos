'use strict';

var http = require('http');
var https = require('https');
var zlib = require('zlib');
var URLModule = require('url');

var DEFAULT_TIMEOUT_MS = 20000;
var DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
var MAX_REDIRECTS = 6;

function decompressStream(res) {
  var enc = String(res.headers['content-encoding'] || '').toLowerCase().trim();
  if (enc === 'gzip' || enc === 'x-gzip') {
    return res.pipe(zlib.createGunzip());
  }
  if (enc === 'deflate') {
    return res.pipe(zlib.createInflate());
  }
  if (enc === 'br' && typeof zlib.createBrotliDecompress === 'function') {
    return res.pipe(zlib.createBrotliDecompress());
  }
  return res;
}

function normalizeHeaders(input) {
  var out = {};
  if (!input || typeof input !== 'object') return out;
  Object.keys(input).forEach(function (k) {
    if (input[k] !== undefined && input[k] !== null) {
      out[k] = String(input[k]);
    }
  });
  return out;
}

function stripCrossOriginAuth(headers) {
  var cleaned = {};
  Object.keys(headers).forEach(function (k) {
    var lk = k.toLowerCase();
    if (lk === 'authorization' || lk === 'cookie' || lk === 'proxy-authorization') return;
    cleaned[k] = headers[k];
  });
  return cleaned;
}

function performRequest(opts, redirectCount) {
  return new Promise(function (resolve, reject) {
    var targetUrl = String(opts.url || '');
    var parsed;
    try {
      parsed = new URLModule.URL(targetUrl);
    } catch (err) {
      reject(new Error('Invalid URL: ' + targetUrl));
      return;
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      reject(new Error('Unsupported protocol: ' + parsed.protocol));
      return;
    }

    var method = String(opts.method || 'GET').toUpperCase();
    var headers = normalizeHeaders(opts.headers);
    if (!headers['Accept-Encoding'] && !headers['accept-encoding']) {
      headers['Accept-Encoding'] = 'gzip, deflate, br';
    }
    if (!headers['User-Agent'] && !headers['user-agent']) {
      headers['User-Agent'] = 'NotflixWebOS/1.0.0';
    }

    var bodyBuf = null;
    if (opts.body !== undefined && opts.body !== null && method !== 'GET' && method !== 'HEAD') {
      if (Buffer.isBuffer(opts.body)) {
        bodyBuf = opts.body;
      } else {
        bodyBuf = Buffer.from(typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body), 'utf8');
      }
      if (!headers['Content-Length'] && !headers['content-length']) {
        headers['Content-Length'] = String(bodyBuf.length);
      }
    }

    var timeoutMs = Math.min(Math.max(Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS, 1000), 60000);
    var maxBytes = Math.min(Math.max(Number(opts.maxBytes) || DEFAULT_MAX_BYTES, 1024), 10 * 1024 * 1024);
    var transport = parsed.protocol === 'https:' ? https : http;

    var reqOpts = {
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: method,
      headers: headers,
      timeout: timeoutMs,
      rejectUnauthorized: opts.allowInsecureTls ? false : true,
    };

    var settled = false;
    function done(err, val) {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(val);
    }

    var req = transport.request(reqOpts, function (res) {
      var status = res.statusCode || 0;
      var location = res.headers.location;
      if (location && [301, 302, 303, 307, 308].indexOf(status) !== -1 && redirectCount < MAX_REDIRECTS) {
        res.resume();
        var nextUrl = new URLModule.URL(location, parsed).toString();
        var nextParsed = new URLModule.URL(nextUrl);
        var sameOrigin = nextParsed.origin === parsed.origin;
        var nextMethod = status === 303 || ((status === 301 || status === 302) && method === 'POST') ? 'GET' : method;
        performRequest(
          {
            url: nextUrl,
            method: nextMethod,
            headers: sameOrigin ? headers : stripCrossOriginAuth(headers),
            body: nextMethod === 'GET' ? null : opts.body,
            timeoutMs: timeoutMs,
            maxBytes: maxBytes,
            binary: opts.binary,
            allowInsecureTls: opts.allowInsecureTls,
          },
          redirectCount + 1
        ).then(
          function (r) { done(null, r); },
          function (e) { done(e); }
        );
        return;
      }

      var stream = decompressStream(res);
      var chunks = [];
      var total = 0;

      stream.on('data', function (chunk) {
        total += chunk.length;
        if (total > maxBytes) {
          req.destroy();
          done(new Error('Response exceeded max size of ' + maxBytes + ' bytes'));
          return;
        }
        chunks.push(chunk);
      });

      stream.on('end', function () {
        var buf = Buffer.concat(chunks);
        var respHeaders = {};
        Object.keys(res.headers).forEach(function (k) {
          respHeaders[k] = Array.isArray(res.headers[k]) ? res.headers[k].join(', ') : String(res.headers[k]);
        });
        done(null, {
          ok: status >= 200 && status < 300,
          status: status,
          statusText: res.statusMessage || '',
          url: targetUrl,
          headers: respHeaders,
          body: opts.binary ? buf.toString('base64') : buf.toString('utf8'),
          isBase64: !!opts.binary,
          buffer: opts.returnBuffer ? buf : undefined,
        });
      });

      stream.on('error', function (err) {
        done(err);
      });
    });

    req.on('timeout', function () {
      req.destroy(new Error('Request timed out after ' + timeoutMs + 'ms'));
    });

    req.on('error', function (err) {
      done(err);
    });

    if (bodyBuf) {
      req.write(bodyBuf);
    }
    req.end();
  });
}

function httpFetch(opts) {
  return performRequest(opts, 0);
}

module.exports = {
  httpFetch: httpFetch,
  stripCrossOriginAuth: stripCrossOriginAuth,
};
