const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function (app) {
    // Proxy /api, /uploads, and /socket.io (including WebSockets) to local Express backend on port 5000.
    // This allows the frontend to run over HTTPS (https://<LAN-IP>:3001) so Chrome/Edge/Safari enable
    // Camera, Microphone, and Screen Sharing on ALL LAN devices without Mixed-Content errors or Chrome flags!
    app.use(
        createProxyMiddleware({
            pathFilter: ['/api', '/uploads', '/socket.io'],
            target: 'http://127.0.0.1:5000',
            changeOrigin: true,
            ws: true,
            on: {
                error: (err, req, res) => {
                    console.error('Proxy error:', err.message);
                    if (res && !res.headersSent && typeof res.writeHead === 'function') {
                        res.writeHead(502, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: 'Backend proxy error: ' + err.message }));
                    }
                },
            },
        })
    );
};
