
process.env.NODE_ENV = 'test';
process.env.NO_DEPRECATION = 'body-parser,express';

// supertest listens on the unspecified address (usually dual-stack "::")
// but always requests 127.0.0.1, so another process holding an IPv4 socket
// on the same ephemeral port can answer the test requests. Bind ephemeral
// test servers to 127.0.0.1 itself, so the requested socket is the server.
// Listening with a host resolves it asynchronously, and supertest needs the
// port immediately, so the IP literal is resolved synchronously instead.
var dns = require('dns');
var http = require('http');
var Test = require('supertest/lib/test');

var serverAddress = Test.prototype.serverAddress;

function listenLoopback (app) {
  var lookup = dns.lookup;

  dns.lookup = function (hostname, options, callback) {
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }

    if (options && options.all) {
      callback(null, [{ address: hostname, family: 4 }]);
    } else {
      callback(null, hostname, 4);
    }
  };

  try {
    return app.listen(0, '127.0.0.1');
  } finally {
    dns.lookup = lookup;
  }
}

// only take over when this Node binds synchronously this way
var probe = listenLoopback(http.createServer());
var supported = probe.address() !== null;
probe.close();

if (supported) {
  Test.prototype.serverAddress = function (app, path) {
    if (!app.address()) this._server = listenLoopback(app);
    return serverAddress.call(this, app, path);
  };
}
