import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import { autenticar } from './middleware/auth.js';
import transacoesRouter from './routes/transacoes.js';
import categoriasRouter from './routes/categorias.js';
import metasRouter from './routes/metas.js';
import notificacoesRouter from './routes/notificacoes.js';
import investimentosRouter from './routes/investimentos.js';
import buscaRouter from './routes/busca.js';
import cotacoesRouter from './routes/cotacoes.js';
import recorrenciasRouter from './routes/recorrencias.js';
import alocacoesRouter from './routes/alocacoes.js';
import configRouter from './routes/config.js';
import { migrar as migrarRecorrencias } from './controllers/recorrenciasController.js';
import { migrar as migrarAlocacoes } from './controllers/alocacoesController.js';
import { migrar as migrarConfig } from './controllers/configController.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// CORS (para o frontend conseguir chamar a API)
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, x-app-password');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});

// Autenticação
app.use(autenticar);

// Rotas
app.use('/api/transacoes', transacoesRouter);
app.use('/api/categorias', categoriasRouter);
app.use('/api/metas', metasRouter);
app.use('/api/notificacoes', notificacoesRouter);
app.use('/api/investimentos', investimentosRouter);
app.use('/api/busca', buscaRouter);
app.use('/api/cotacoes', cotacoesRouter);
app.use('/api/recorrencias', recorrenciasRouter);
app.use('/api/alocacoes', alocacoesRouter);
app.use('/api/config', configRouter);

// Migrations e start
Promise.all([migrarRecorrencias(), migrarAlocacoes(), migrarConfig()])
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor rodando em http://localhost:${PORT}`);
        });
    })
    .catch(e => {
        console.error('Falha na migration:', e);
        process.exit(1);
    });
