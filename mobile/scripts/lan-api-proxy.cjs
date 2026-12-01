// LAN proxy for the phone: 0.0.0.0:8011 -> Laravel on 127.0.0.1:8010.
// Windows Firewall allows Node (not PHP) on the Private network, so the phone reaches the API through this.
const http = require('http');
const PORT = 8011;
http
  .createServer((req, res) => {
    const up = http.request(
      { host: '127.0.0.1', port: 8010, method: req.method, path: req.url, headers: req.headers },
      (r) => {
        res.writeHead(r.statusCode || 502, r.headers);
        r.pipe(res);
      },
    );
    up.on('error', (e) => {
      res.writeHead(502, { 'content-type': 'text/plain' });
      res.end('API not reachable: ' + e.message);
    });
    req.pipe(up);
  })
  .listen(PORT, '0.0.0.0', () => console.log('LAN API proxy on :' + PORT));
