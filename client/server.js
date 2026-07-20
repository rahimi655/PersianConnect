const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from client/public
app.use(express.static(path.join(__dirname, '../client/public')));

// Proxy API requests to backend server
const { createProxyMiddleware } = require('http-proxy-middleware');

if (process.env.BACKEND_URL) {
  app.use('/api', createProxyMiddleware({
    target: process.env.BACKEND_URL,
    changeOrigin: true
  }));
  
  app.use('/socket.io', createProxyMiddleware({
    target: process.env.BACKEND_URL,
    changeOrigin: true,
    ws: true
  }));
}

// Routes
app.get('/', (req, res) => {
  res.redirect('/hospital.html');
});

app.get('/hospital', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/public/hospital.html'));
});

app.get('/interpreter', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/public/interpreter.html'));
});

app.listen(PORT, () => {
  console.log(`Frontend server running on http://localhost:${PORT}`);
  console.log(`Hospital portal: http://localhost:${PORT}/hospital.html`);
  console.log(`Interpreter portal: http://localhost:${PORT}/interpreter.html`);
});
