import pool from '../database/connection.js';
import PDFDocument from 'pdfkit';

function filtroData(ano, mes) {
    return {
        sql: 'YEAR(data) = ? AND MONTH(data) = ?',
        params: [ano, mes]
    };
}

export async function listar(req, res) {
    try {
        const { ano, mes, tipo, categoria, limite, offset } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        const lim = parseInt(limite) || 50;
        const off = parseInt(offset) || 0;

        let sql = 'SELECT * FROM transacoes WHERE YEAR(data) = ? AND MONTH(data) = ?';
        const params = [ano, mes];

        if (tipo && tipo !== 'todos') {
            sql += ' AND tipo = ?';
            params.push(tipo);
        }

        if (categoria && categoria !== 'todos') {
            sql += ' AND categoria = ?';
            params.push(categoria);
        }

        sql += ' ORDER BY data DESC LIMIT ? OFFSET ?';
        params.push(lim, off);

        const [rows] = await pool.query(sql, params);
        res.json(rows);
    } catch (e) {
        console.error('Erro ao listar transações:', e);
        res.status(500).json({ erro: 'Erro interno ao listar transações' });
    }
}

export async function totalTransacoes(req, res) {
    try {
        const { ano, mes, tipo, categoria } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        let sql = 'SELECT COUNT(*) AS total FROM transacoes WHERE YEAR(data) = ? AND MONTH(data) = ?';
        const params = [ano, mes];

        if (tipo && tipo !== 'todos') { sql += ' AND tipo = ?'; params.push(tipo); }
        if (categoria && categoria !== 'todos') { sql += ' AND categoria = ?'; params.push(categoria); }

        const [rows] = await pool.query(sql, params);
        res.json({ total: rows[0].total });
    } catch (e) {
        console.error('Erro ao contar transações:', e);
        res.status(500).json({ erro: 'Erro interno' });
    }
}

export async function resumo(req, res) {
    try {
        const { ano, mes } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        const filtro = filtroData(ano, mes);

        const [rows] = await pool.query(`
            SELECT
                SUM(CASE WHEN tipo = 'receita' THEN valor ELSE 0 END) AS receitas,
                SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE 0 END) AS despesas
            FROM transacoes
            WHERE ${filtro.sql}
        `, filtro.params);

        const { receitas, despesas } = rows[0];
        res.json({
            receitas: Number(receitas) || 0,
            despesas: Number(despesas) || 0,
            saldo: (Number(receitas) || 0) - (Number(despesas) || 0)
        });
    } catch (e) {
        console.error('Erro ao calcular resumo:', e);
        res.status(500).json({ erro: 'Erro interno ao calcular resumo' });
    }
}

export async function criar(req, res) {
    try {
        const { valor, tipo, categoria, data, descricao } = req.body;

        if (!valor || !tipo) {
            return res.status(400).json({ erro: 'Valor e tipo são obrigatórios' });
        }

        const valorNumerico = parseFloat(String(valor).replace(',', '.'));

        if (isNaN(valorNumerico) || valorNumerico <= 0) {
            return res.status(400).json({ erro: 'Valor inválido' });
        }

        const dataFinal = data || new Date().toISOString().split('T')[0];

        const [result] = await pool.query(
            'INSERT INTO transacoes (valor, tipo, categoria, data, descricao) VALUES (?, ?, ?, ?, ?)',
            [valorNumerico, tipo, categoria || 'Outros', dataFinal, descricao || null]
        );

        res.status(201).json({ id: result.insertId, valor: valorNumerico, tipo, categoria, data: dataFinal, descricao });
    } catch (e) {
        console.error('Erro ao criar transação:', e);
        res.status(500).json({ erro: 'Erro interno ao criar transação' });
    }
}

export async function atualizar(req, res) {
    try {
        const { valor, tipo, categoria, data, descricao } = req.body;

        if (!valor || !tipo) {
            return res.status(400).json({ erro: 'Valor e tipo são obrigatórios' });
        }

        const dataEdicao = new Date().toISOString().split('T')[0];

        const [result] = await pool.query(
            `UPDATE transacoes SET valor = ?, tipo = ?, categoria = ?, data = ?, descricao = ?, data_edicao = ? WHERE id = ?`,
            [valor, tipo, categoria, data || null, descricao || null, dataEdicao, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ erro: 'Transação não encontrada' });
        }

        res.json({ id: req.params.id, valor, tipo, categoria, data, descricao, dataEdicao });
    } catch (e) {
        console.error('Erro ao atualizar transação:', e);
        res.status(500).json({ erro: 'Erro interno ao atualizar transação' });
    }
}

export async function deletar(req, res) {
    try {
        const [result] = await pool.query(
            'DELETE FROM transacoes WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ erro: 'Transação não encontrada' });
        }

        res.status(204).send();
    } catch (e) {
        console.error('Erro ao deletar transação:', e);
        res.status(500).json({ erro: 'Erro interno ao deletar transação' });
    }
}

export async function fluxoPorMes(req, res) {
    try {
        const { ano } = req.query;

        let sql = `
            SELECT 
                DATE_FORMAT(data, '%Y-%m') AS mes,
                SUM(CASE WHEN tipo = 'receita' THEN valor ELSE 0 END) AS receitas,
                SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE 0 END) AS despesas
            FROM transacoes
        `;

        const params = [];

        if (ano) {
            sql += ' WHERE YEAR(data) = ?';
            params.push(ano);
        }

        sql += ' GROUP BY mes ORDER BY mes ASC';

        const [rows] = await pool.query(sql, params);
        res.json(rows);
    } catch (e) {
        console.error('Erro ao calcular fluxo:', e);
        res.status(500).json({ erro: 'Erro interno ao calcular fluxo' });
    }
}

export async function gastosPorCategoria(req, res) {
    try {
        const { ano, mes } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        const filtro = filtroData(ano, mes);

        const [rows] = await pool.query(`
            SELECT categoria, SUM(valor) AS total
            FROM transacoes
            WHERE tipo = 'despesa' AND ${filtro.sql}
            GROUP BY categoria
            ORDER BY total DESC
        `, filtro.params);

        res.json(rows);
    } catch (e) {
        console.error('Erro ao calcular gastos por categoria:', e);
        res.status(500).json({ erro: 'Erro interno ao calcular gastos por categoria' });
    }
}

export async function receitasPorCategoria(req, res) {
    try {
        const { ano, mes } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        const [rows] = await pool.query(`
            SELECT categoria, SUM(valor) AS total
            FROM transacoes
            WHERE tipo = 'receita' AND YEAR(data) = ? AND MONTH(data) = ?
            GROUP BY categoria
            ORDER BY total DESC
        `, [ano, mes]);

        res.json(rows);
    } catch (e) {
        console.error('Erro ao calcular receitas por categoria:', e);
        res.status(500).json({ erro: 'Erro interno ao calcular receitas por categoria' });
    }
}

export async function resumoComparativo(req, res) {
    try {
        const { ano, mes } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        const anoAtual = parseInt(ano);
        const mesAtual = parseInt(mes);

        // calcula o mês anterior (atravessa ano se necessário)
        const dataAnterior = new Date(anoAtual, mesAtual - 2, 1);
        const anoAnterior = dataAnterior.getFullYear();
        const mesAnterior = dataAnterior.getMonth() + 1;

        const [rows] = await pool.query(`
            SELECT
                YEAR(data) AS ano,
                MONTH(data) AS mes,
                SUM(CASE WHEN tipo = 'receita' THEN valor ELSE 0 END) AS receitas,
                SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE 0 END) AS despesas
            FROM transacoes
            WHERE (YEAR(data) = ? AND MONTH(data) = ?)
               OR (YEAR(data) = ? AND MONTH(data) = ?)
            GROUP BY YEAR(data), MONTH(data)
        `, [anoAtual, mesAtual, anoAnterior, mesAnterior]);

        const atual = rows.find(r => r.ano == anoAtual && r.mes == mesAtual)
            || { receitas: 0, despesas: 0 };
        const anterior = rows.find(r => r.ano == anoAnterior && r.mes == mesAnterior)
            || { receitas: 0, despesas: 0 };

        const calcVar = (a, b) => {
            if (!b || b == 0) return null;
            return ((a - b) / b) * 100;
        };

        const receitasAtual = Number(atual.receitas) || 0;
        const despesasAtual = Number(atual.despesas) || 0;
        const saldoAtual = receitasAtual - despesasAtual;

        const receitasAnterior = Number(anterior.receitas) || 0;
        const despesasAnterior = Number(anterior.despesas) || 0;
        const saldoAnterior = receitasAnterior - despesasAnterior;

        res.json({
            atual: {
                receitas: receitasAtual,
                despesas: despesasAtual,
                saldo: saldoAtual
            },
            anterior: {
                receitas: receitasAnterior,
                despesas: despesasAnterior,
                saldo: saldoAnterior
            },
            variacao: {
                receitas: calcVar(receitasAtual, receitasAnterior),
                despesas: calcVar(despesasAtual, despesasAnterior),
                saldo: calcVar(saldoAtual, saldoAnterior)
            }
        });
    } catch (e) {
        console.error('Erro ao calcular resumo comparativo:', e);
        res.status(500).json({ erro: 'Erro interno ao calcular resumo comparativo' });
    }
}

// helper para buscar transações com filtros (reutilizado na exportação)
async function buscarTransacoesParaExportar(ano, mes, tipo, categoria) {
    let sql = 'SELECT data, categoria, descricao, tipo, valor FROM transacoes WHERE YEAR(data) = ? AND MONTH(data) = ?';
    const params = [ano, mes];

    if (tipo && tipo !== 'todos') {
        sql += ' AND tipo = ?';
        params.push(tipo);
    }
    if (categoria && categoria !== 'todos') {
        sql += ' AND categoria = ?';
        params.push(categoria);
    }
    sql += ' ORDER BY data DESC';

    const [rows] = await pool.query(sql, params);
    return rows;
}

export async function exportarCsv(req, res) {
    try {
        const { ano, mes, tipo, categoria } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        const rows = await buscarTransacoesParaExportar(ano, mes, tipo, categoria);

        const linhas = ['Data,Categoria,Descrição,Tipo,Valor'];
        rows.forEach(t => {
            const data = t.data ? new Date(t.data).toLocaleDateString('pt-BR') : '';
            const descricao = (t.descricao || '').replace(/,/g, ';');
            const valor = Number(t.valor).toFixed(2).replace('.', ',');
            linhas.push(`${data},${t.categoria},${descricao},${t.tipo},${valor}`);
        });

        const csv = linhas.join('\n');

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="extrato-${mes.toString().padStart(2,'0')}-${ano}.csv"`);
        res.send('\uFEFF' + csv); // BOM para Excel reconhecer UTF-8
    } catch (e) {
        console.error('Erro ao exportar CSV:', e);
        res.status(500).json({ erro: 'Erro interno ao exportar CSV' });
    }
}

export async function exportarPdf(req, res) {
    try {
        const { ano, mes, tipo, categoria } = req.query;

        if (!ano || !mes) {
            return res.status(400).json({ erro: 'ano e mes são obrigatórios' });
        }

        const rows = await buscarTransacoesParaExportar(ano, mes, tipo, categoria);

        const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                       'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
        const nomeMes = meses[parseInt(mes) - 1];

        const doc = new PDFDocument({ margin: 40, size: 'A4' });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="extrato-${mes.toString().padStart(2,'0')}-${ano}.pdf"`);
        doc.pipe(res);

        // Cabeçalho
        doc.fontSize(18).text(`Extrato — ${nomeMes} ${ano}`, { align: 'center' });
        doc.moveDown(0.5);

        // Totais
        const totalReceitas = rows.filter(r => r.tipo === 'receita').reduce((s, r) => s + Number(r.valor), 0);
        const totalDespesas = rows.filter(r => r.tipo === 'despesa').reduce((s, r) => s + Number(r.valor), 0);
        const saldo = totalReceitas - totalDespesas;

        const fmt = v => `R$ ${v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

        doc.fontSize(10).text(`Receitas: ${fmt(totalReceitas)}   Despesas: ${fmt(totalDespesas)}   Saldo: ${fmt(saldo)}`, { align: 'center' });
        doc.moveDown(1);

        // Tabela — cabeçalho
        const colX = [40, 100, 200, 350, 430];
        doc.fontSize(9).font('Helvetica-Bold');
        doc.text('Data', colX[0], doc.y, { width: 60 });
        doc.text('Categoria', colX[1], doc.y - doc.currentLineHeight(), { width: 100 });
        doc.text('Descrição', colX[2], doc.y - doc.currentLineHeight(), { width: 150 });
        doc.text('Tipo', colX[3], doc.y - doc.currentLineHeight(), { width: 80 });
        doc.text('Valor', colX[4], doc.y - doc.currentLineHeight(), { width: 80 });
        doc.moveDown(0.3);
        doc.moveTo(40, doc.y).lineTo(560, doc.y).stroke();
        doc.moveDown(0.3);

        // Linhas
        doc.font('Helvetica').fontSize(9);
        rows.forEach(t => {
            const y = doc.y;
            const data = t.data ? new Date(t.data).toLocaleDateString('pt-BR') : '';
            doc.text(data, colX[0], y, { width: 60 });
            doc.text(t.categoria || '', colX[1], y, { width: 100 });
            doc.text(t.descricao || '', colX[2], y, { width: 150 });
            doc.text(t.tipo, colX[3], y, { width: 80 });
            doc.text(fmt(Number(t.valor)), colX[4], y, { width: 80 });
            doc.moveDown(0.5);

            // nova página se necessário
            if (doc.y > 750) doc.addPage();
        });

        doc.end();
    } catch (e) {
        console.error('Erro ao exportar PDF:', e);
        if (!res.headersSent) res.status(500).json({ erro: 'Erro interno ao exportar PDF' });
    }
}
