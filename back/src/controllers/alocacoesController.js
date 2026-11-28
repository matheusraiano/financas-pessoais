import pool from '../database/connection.js';

export async function migrar() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS alocacoes_alvo (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            percentual_alvo DECIMAL(5,2) NOT NULL,
            UNIQUE KEY unico_ativo (nome)
        )
    `);
}

export async function listar(req, res) {
    try {
        const [rows] = await pool.query('SELECT * FROM alocacoes_alvo ORDER BY nome');
        res.json(rows);
    } catch (e) {
        console.error('Erro ao listar alocações:', e);
        res.status(500).json({ erro: 'Erro interno' });
    }
}

export async function salvar(req, res) {
    try {
        const { nome, percentual_alvo } = req.body;
        if (!nome || percentual_alvo === undefined) {
            return res.status(400).json({ erro: 'nome e percentual_alvo são obrigatórios' });
        }

        await pool.query(
            `INSERT INTO alocacoes_alvo (nome, percentual_alvo)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE percentual_alvo = VALUES(percentual_alvo)`,
            [nome.toUpperCase(), percentual_alvo]
        );

        res.status(201).json({ ok: true });
    } catch (e) {
        console.error('Erro ao salvar alocação:', e);
        res.status(500).json({ erro: 'Erro interno' });
    }
}

export async function deletar(req, res) {
    try {
        const [result] = await pool.query('DELETE FROM alocacoes_alvo WHERE id = ?', [req.params.id]);
        if (result.affectedRows === 0) return res.status(404).json({ erro: 'Não encontrado' });
        res.status(204).send();
    } catch (e) {
        console.error('Erro ao deletar alocação:', e);
        res.status(500).json({ erro: 'Erro interno' });
    }
}

/**
 * GET /api/alocacoes/rebalanceamento
 * Cruza metas com carteira real (renda variável via cotações + renda fixa por custo).
 */
export async function rebalanceamento(req, res) {
    try {
        const [alvos] = await pool.query('SELECT * FROM alocacoes_alvo');
        if (alvos.length === 0) return res.json([]);

        // Busca carteira completa
        const [ativos] = await pool.query(`
            SELECT
                nome,
                tipo,
                SUM(CASE WHEN operacao = 'aporte' THEN valor ELSE -valor END) AS custo_total,
                SUM(CASE WHEN operacao = 'aporte' THEN cotas ELSE -cotas END) AS total_cotas
            FROM investimentos
            GROUP BY nome, tipo
            HAVING custo_total > 0
        `);

        // Calcula valor atual de cada ativo (usa custo para renda fixa e renda variável sem cotação)
        const BRAPI_BASE = 'https://brapi.dev/api';
        const BRAPI_TOKEN = process.env.BRAPI_TOKEN;
        const BRAPI_HEADERS = BRAPI_TOKEN ? { Authorization: `Bearer ${BRAPI_TOKEN}` } : {};

        const valoresAtivos = {};
        let totalPatrimonio = 0;

        await Promise.all(ativos.map(async ativo => {
            const nome = ativo.nome;
            const custo = Number(ativo.custo_total);
            const cotas = Number(ativo.total_cotas);
            let valorAtual = custo;

            if (ativo.tipo === 'renda_variavel' && cotas > 0) {
                try {
                    const url = `${BRAPI_BASE}/quote/${nome}`;
                    const r = await fetch(url, { headers: BRAPI_HEADERS });
                    if (r.ok) {
                        const json = await r.json();
                        const preco = json.results?.[0]?.regularMarketPrice;
                        if (preco) valorAtual = cotas * preco;
                    }
                } catch {}
            }

            valoresAtivos[nome] = valorAtual;
            totalPatrimonio += valorAtual;
        }));

        // Monta resultado do rebalanceamento
        const resultado = alvos.map(alvo => {
            const nomeAlvo = alvo.nome.toUpperCase();
            const valorAtual = valoresAtivos[nomeAlvo] || 0;
            const percentualAtual = totalPatrimonio > 0
                ? parseFloat(((valorAtual / totalPatrimonio) * 100).toFixed(2))
                : 0;
            const percentualAlvo = Number(alvo.percentual_alvo);
            const valorAlvo = parseFloat(((percentualAlvo / 100) * totalPatrimonio).toFixed(2));
            const diferencaReais = parseFloat((valorAlvo - valorAtual).toFixed(2));

            let acao = 'ok';
            if (diferencaReais > 1) acao = 'comprar';
            else if (diferencaReais < -1) acao = 'vender';

            return {
                id: alvo.id,
                ativo: nomeAlvo,
                percentual_alvo: percentualAlvo,
                percentual_atual: percentualAtual,
                valor_atual: parseFloat(valorAtual.toFixed(2)),
                valor_alvo: valorAlvo,
                diferenca_reais: diferencaReais,
                acao
            };
        });

        res.json({ resultado, total_patrimonio: parseFloat(totalPatrimonio.toFixed(2)) });
    } catch (e) {
        console.error('Erro ao calcular rebalanceamento:', e);
        res.status(500).json({ erro: 'Erro interno ao calcular rebalanceamento' });
    }
}
