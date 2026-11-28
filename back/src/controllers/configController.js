import pool from '../database/connection.js';
import { invalidarCacheSenha } from '../middleware/auth.js';

export async function migrar() {
    // Cria tabela de config se não existir
    await pool.query(`
        CREATE TABLE IF NOT EXISTS config (
            chave VARCHAR(100) PRIMARY KEY,
            valor TEXT NOT NULL
        )
    `);

    // Insere senha padrão se ainda não existir
    await pool.query(`
        INSERT IGNORE INTO config (chave, valor) VALUES ('app_password', '123456')
    `);
}

/** Busca a senha atual do banco (usado pelo middleware de auth). */
export async function buscarSenha() {
    const [rows] = await pool.query(
        "SELECT valor FROM config WHERE chave = 'app_password'"
    );
    return rows[0]?.valor || '123456';
}

/** GET /api/config/senha — retorna se a senha atual está correta (apenas para validação do frontend). */
export async function verificarSenha(req, res) {
    // Esse endpoint é chamado pelo frontend para confirmar a senha antes de exibir o app.
    // A autenticação real já foi feita pelo middleware antes de chegar aqui.
    res.json({ ok: true });
}

/** PUT /api/config/senha — altera a senha. Body: { senha_atual, senha_nova } */
export async function alterarSenha(req, res) {
    try {
        const { senha_atual, senha_nova } = req.body;

        if (!senha_atual || !senha_nova) {
            return res.status(400).json({ erro: 'senha_atual e senha_nova são obrigatórios' });
        }

        if (senha_nova.length < 4) {
            return res.status(400).json({ erro: 'A nova senha deve ter pelo menos 4 caracteres' });
        }

        // Valida senha atual
        const senhaCorreta = await buscarSenha();
        if (senha_atual !== senhaCorreta) {
            return res.status(401).json({ erro: 'Senha atual incorreta' });
        }

        await pool.query(
            "UPDATE config SET valor = ? WHERE chave = 'app_password'",
            [senha_nova]
        );

        // Invalida o cache do middleware para que a nova senha valha imediatamente
        invalidarCacheSenha();

        res.json({ ok: true, mensagem: 'Senha alterada com sucesso' });
    } catch (e) {
        console.error('Erro ao alterar senha:', e);
        res.status(500).json({ erro: 'Erro interno ao alterar senha' });
    }
}
