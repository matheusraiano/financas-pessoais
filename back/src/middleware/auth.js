import { buscarSenha } from '../controllers/configController.js';

// Cache simples: evita consultar o banco em toda requisição.
// Invalidado quando a senha é alterada via PUT /api/config/senha.
let senhaCache = null;
let cacheExpiry = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

export function invalidarCacheSenha() {
    senhaCache = null;
    cacheExpiry = 0;
}

export async function autenticar(req, res, next) {
    // Permite requisições OPTIONS (preflight CORS) sem autenticação
    if (req.method === 'OPTIONS') return next();

    const senhaHeader = req.headers['x-app-password'];

    // Atualiza cache se expirado
    if (!senhaCache || Date.now() > cacheExpiry) {
        try {
            senhaCache = await buscarSenha();
            cacheExpiry = Date.now() + CACHE_TTL;
        } catch {
            // Se o banco ainda não está disponível (boot), cai na senha do .env como fallback
            senhaCache = process.env.APP_PASSWORD || '123456';
        }
    }

    if (senhaHeader !== senhaCache) {
        return res.status(401).json({ erro: 'Não autorizado' });
    }

    next();
}
