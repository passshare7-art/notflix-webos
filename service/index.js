'use strict';

var Service = require('webos-service');
var httpProxy = require('./lib/httpProxy');
var subtitleUtils = require('./lib/subtitleUtils');
var companion = require('./lib/companionServer');

var service = new Service('com.notflix.webos.service');
var companionCtrl = companion.createCompanionController();

service.register('ping', function (message) {
  message.respond({
    returnValue: true,
    ok: true,
    service: 'com.notflix.webos.service',
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    ips: companion.getLocalIps(),
  });
});

service.register('getNetworkInfo', function (message) {
  message.respond({
    returnValue: true,
    ips: companion.getLocalIps(),
  });
});

service.register('fetch', function (message) {
  var payload = message.payload || {};
  if (!payload.url) {
    message.respond({ returnValue: false, errorText: 'Missing url' });
    return;
  }
  httpProxy
    .httpFetch({
      url: payload.url,
      method: payload.method || 'GET',
      headers: payload.headers || {},
      body: payload.body,
      timeoutMs: payload.timeoutMs || 20000,
      maxBytes: payload.maxBytes || 5 * 1024 * 1024,
      binary: !!payload.binary,
      allowInsecureTls: !!payload.allowInsecureTls,
    })
    .then(function (res) {
      message.respond({
        returnValue: true,
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        url: res.url,
        headers: res.headers,
        body: res.body,
        isBase64: res.isBase64,
      });
    })
    .catch(function (err) {
      message.respond({
        returnValue: false,
        ok: false,
        status: 0,
        errorText: String(err && err.message ? err.message : err),
      });
    });
});

service.register('fetchSubtitle', function (message) {
  var payload = message.payload || {};
  if (!payload.url) {
    message.respond({ returnValue: false, errorText: 'Missing url' });
    return;
  }
  httpProxy
    .httpFetch({
      url: payload.url,
      method: 'GET',
      headers: payload.headers || {},
      timeoutMs: payload.timeoutMs || 20000,
      maxBytes: 4 * 1024 * 1024,
      returnBuffer: true,
      allowInsecureTls: !!payload.allowInsecureTls,
    })
    .then(function (res) {
      if (!res.ok || !res.buffer) {
        message.respond({
          returnValue: false,
          status: res.status,
          errorText: 'HTTP ' + res.status,
        });
        return;
      }
      var vtt = subtitleUtils.toWebVtt(res.buffer, payload.url);
      message.respond({
        returnValue: true,
        status: res.status,
        vtt: vtt,
      });
    })
    .catch(function (err) {
      message.respond({
        returnValue: false,
        errorText: String(err && err.message ? err.message : err),
      });
    });
});

service.register('companionStart', function (message) {
  var port = (message.payload && message.payload.port) || 8097;
  companionCtrl
    .start(port)
    .then(function (info) {
      var ip = info.ips && info.ips[0] ? info.ips[0] : '127.0.0.1';
      message.respond({
        returnValue: true,
        port: info.port,
        code: info.code,
        ips: info.ips,
        url: 'http://' + ip + ':' + info.port + '/?code=' + info.code,
      });
    })
    .catch(function (err) {
      message.respond({
        returnValue: false,
        errorText: String(err && err.message ? err.message : err),
      });
    });
});

service.register('companionStop', function (message) {
  companionCtrl.stop();
  message.respond({ returnValue: true });
});

service.register('companionPoll', function (message) {
  message.respond({
    returnValue: true,
    events: companionCtrl.poll(),
  });
});

service.register('keepAwake', function (message) {
  // Screensaver inhibition via webOS tvpower is attempted from app or service when permitted.
  // In standard Developer Mode, tvpower may return denied; report gracefully.
  var enable = !!(message.payload && message.payload.enable);
  try {
    service.call(
      'luna://com.webos.service.tvpower/power/registerScreenSaverRequest',
      { subscribe: false, clientName: 'com.notflix.webos' },
      function (res) {
        message.respond({
          returnValue: true,
          requested: enable,
          tvpowerResult: res && res.payload ? res.payload : null,
        });
      }
    );
  } catch (err) {
    message.respond({
      returnValue: true,
      requested: enable,
      tvpowerError: String(err && err.message ? err.message : err),
    });
  }
});
