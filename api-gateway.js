const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

const LOGIN_SERVICE_URL = process.env.LOGIN_SERVICE_URL || 'http://localhost:3002';
const FILMES_SERVICE_URL = process.env.FILMES_SERVICE_URL || 'http://localhost:3003';
const CHAVE_INTERNA_GATEWAY = process.env.GATEWAY_SECRET || 'segredo-gateway-filmes-2026';

app.get('/', (req, res) => {
    res.json({ status: 'API Gateway Online - Rotas: /auth e /filmes' });
});

// 1. Rotas /auth/** -> Backend de Login (converte /auth/login em /api/login)
app.use('/auth', createProxyMiddleware({
    target: LOGIN_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/': '/api/'
    }
}));

// 2. Rotas /filmes/** -> Backend de Filmes (injeta o header secreto e mantém /filmes)
app.use('/filmes', createProxyMiddleware({
    target: FILMES_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: {
        '^/': '/filmes/'
    },
    on: {
        proxyReq: (proxyReq) => {
            proxyReq.setHeader('x-gateway-secret', CHAVE_INTERNA_GATEWAY);
        }
    }
}));

app.listen(PORT, '0.0.0.0', () => {
    console.log(`API Gateway rodando na porta ${PORT}`);
});
