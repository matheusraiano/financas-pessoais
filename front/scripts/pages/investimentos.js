import { formatarData, formatarValor } from '../services/utils.js';
import { getPeriodo } from '../services/periodo.js';
import { verificarBadgeNotificacoes } from '../services/notificacoes.js';
import { API } from '../services/config.js';
import { getHeaders } from '../services/auth.js';

let filtroTipo = 'todos';
let graficoEvolucao = null;

export async function inicializarInvestimentos(cleanupFunctions) {
    document.getElementById('inv-data').value = new Date().toISOString().split('T')[0];

    await atualizarTudo();

    // filtros
    document.querySelectorAll('.filtro-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filtro-btn').forEach(b => b.classList.remove('ativo'));
            btn.classList.add('ativo');
            filtroTipo = btn.dataset.tipo;
            carregarAtivos();
            carregarAportes();
        });
    });

    // form novo aporte
    document.getElementById('form-aporte').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = 'Registrando...';

        const res = await fetch(`${API}/investimentos`, {
            method: 'POST',
            headers: getHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
                nome: document.getElementById('inv-nome').value,
                tipo: document.getElementById('inv-tipo').value,
                operacao: document.getElementById('inv-operacao').value,
                valor: document.getElementById('inv-valor').value,
                cotas: document.getElementById('inv-cotas').value || null,
                data: document.getElementById('inv-data').value
            })
        });

        if (!res.ok) {
            const erro = await res.json();
            alert(erro.erro || 'Erro ao registrar aporte.');
        } else {
            e.target.reset();
            document.getElementById('inv-data').value = new Date().toISOString().split('T')[0];
            await atualizarTudo();
        }

        btn.disabled = false;
        btn.textContent = 'Registrar';
    });

    // simulador CDI
    document.getElementById('btn-simular').addEventListener('click', async () => {
        const valor = document.getElementById('sim-valor').value;
        const taxa = document.getElementById('sim-taxa').value;
        const dias = document.getElementById('sim-dias').value;

        if (!valor || !dias) return;

        const params = new URLSearchParams({ valor, taxa: taxa || 100, dias });
        const res = await fetch(`${API}/cotacoes/cdi?${params}`, { headers: getHeaders() });
        const { simulacao } = await res.json();

        if (!simulacao) return;

        document.getElementById('sim-valor-final').textContent = formatarValor(simulacao.valor_final);
        document.getElementById('sim-rendimento').textContent = formatarValor(simulacao.rendimento);
        document.getElementById('sim-rentabilidade').textContent = `${simulacao.rendimento_percent}%`;
        document.getElementById('simulador-resultado').style.display = 'grid';
    });

    // form de alocação alvo (#6)
    document.getElementById('form-alocacao').addEventListener('submit', async (e) => {
        e.preventDefault();
        const nome = document.getElementById('aloc-nome').value.trim().toUpperCase();
        const percentual_alvo = parseFloat(document.getElementById('aloc-percentual').value);
        await fetch(`${API}/alocacoes`, {
            method: 'POST',
            headers: getHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ nome, percentual_alvo })
        });
        e.target.reset();
        await carregarRebalanceamento();
    });

    // fechar gráfico
    document.getElementById('btn-fechar-grafico').addEventListener('click', () => {
        document.getElementById('bloco-grafico-ativo').style.display = 'none';
        if (graficoEvolucao) { graficoEvolucao.destroy(); graficoEvolucao = null; }
    });

    cleanupFunctions.push(() => {
        if (graficoEvolucao) { graficoEvolucao.destroy(); graficoEvolucao = null; }
    });
}

async function atualizarTudo() {
    await Promise.all([
        carregarTotal(),
        carregarAtivos(),
        carregarAportes(),
        carregarRentabilidadeCarteira(),
        carregarCdi(),
        carregarRendaPassiva(),
        carregarRebalanceamento(),
        verificarBadgeNotificacoes()
    ]);
}

// ─── Total investido ────────────────────────────────────────────────────────

async function carregarTotal() {
    try {
        const res = await fetch(`${API}/investimentos/total`, { headers: getHeaders() });
        const { total, renda_fixa, renda_variavel } = await res.json();
        document.getElementById('inv-total').textContent = formatarValor(total);
        document.getElementById('inv-renda-fixa').textContent = formatarValor(renda_fixa);
        document.getElementById('inv-renda-variavel').textContent = formatarValor(renda_variavel);
    } catch (e) {
        console.error('Erro ao carregar total:', e);
    }
}

// ─── Rentabilidade geral da carteira ────────────────────────────────────────

async function carregarRentabilidadeCarteira() {
    try {
        const res = await fetch(`${API}/cotacoes/resumo-carteira`, { headers: getHeaders() });
        if (!res.ok) return;
        const d = await res.json();

        if (d.renda_variavel_custo === 0) return;

        document.getElementById('bloco-rentabilidade-carteira').style.display = 'block';
        document.getElementById('rent-valor-mercado').textContent = formatarValor(d.valor_mercado);
        document.getElementById('rent-custo-total').textContent = formatarValor(d.custo_total);

        const ganhoEl = document.getElementById('rent-ganho-reais');
        const percentEl = document.getElementById('rent-ganho-percent');
        const positivo = d.ganho_reais >= 0;

        ganhoEl.textContent = `${positivo ? '+' : ''}${formatarValor(d.ganho_reais)}`;
        ganhoEl.className = `rent-valor ${positivo ? 'positivo' : 'negativo'}`;
        percentEl.textContent = `${positivo ? '+' : ''}${d.ganho_percent}%`;
        percentEl.className = `rent-valor ${positivo ? 'positivo' : 'negativo'}`;

        document.getElementById('rent-atualizado').textContent = `atualizado agora`;

        const aviso = document.getElementById('rent-aviso-sem-cotacao');
        if (d.ativos_sem_cotacao > 0) {
            aviso.textContent = `⚠️ ${d.ativos_sem_cotacao} ativo${d.ativos_sem_cotacao > 1 ? 's' : ''} sem cotação disponível — calculado com custo.`;
            aviso.style.display = 'block';
        } else {
            aviso.style.display = 'none';
        }
    } catch (e) {
        console.error('Erro ao carregar rentabilidade da carteira:', e);
    }
}

// ─── CDI ─────────────────────────────────────────────────────────────────────

async function carregarCdi() {
    try {
        const res = await fetch(`${API}/cotacoes/cdi`, { headers: getHeaders() });
        const { cdi } = await res.json();
        document.getElementById('cdi-anual').textContent = `${cdi.anual}% a.a.`;
        document.getElementById('cdi-diario').textContent = `${cdi.diaria}% a.d.`;
    } catch {
        document.getElementById('cdi-anual').textContent = 'Indisponível';
    }
}

// ─── Cards de ativos ─────────────────────────────────────────────────────────

async function carregarAtivos() {
    try {
        const [resumoRes, cotacoesRes] = await Promise.all([
            fetch(`${API}/investimentos/resumo`, { headers: getHeaders() }),
            fetch(`${API}/cotacoes`, { headers: getHeaders() })
        ]);

        let ativos = await resumoRes.json();
        const cotacoes = cotacoesRes.ok ? await cotacoesRes.json() : [];

        // mapa ticker → cotação
        const mapaCotacoes = {};
        cotacoes.forEach(c => { mapaCotacoes[c.ticker] = c; });

        if (filtroTipo !== 'todos') {
            ativos = ativos.filter(a => a.tipo === filtroTipo);
        }

        const container = document.getElementById('cards-ativos');
        container.innerHTML = '';

        if (ativos.length === 0) {
            container.innerHTML = '<p class="inv-vazio">Nenhum ativo encontrado.</p>';
            return;
        }

        ativos.forEach(a => {
            const cotacao = mapaCotacoes[a.nome];
            const temCotacao = cotacao?.cotacao_encontrada;

            const div = document.createElement('div');
            div.className = 'card-ativo';

            // parte do ganho/perda (só para renda variável com cotação)
            let htmlRentabilidade = '';
            if (a.tipo === 'renda_variavel' && temCotacao) {
                const positivo = cotacao.ganho_reais >= 0;
                const sinal = positivo ? '+' : '';
                const classeGanho = positivo ? 'positivo' : 'negativo';
                const varDia = cotacao.variacao_dia;
                const classeVar = varDia >= 0 ? 'positivo' : 'negativo';

                htmlRentabilidade = `
                    <div class="card-ativo-rentabilidade">
                        <div class="rent-linha">
                            <span class="rent-label">Preço atual</span>
                            <span class="rent-preco">${formatarValor(cotacao.preco_atual)}
                                <span class="rent-var ${classeVar}">${varDia >= 0 ? '+' : ''}${varDia?.toFixed(2)}% hoje</span>
                            </span>
                        </div>
                        <div class="rent-linha">
                            <span class="rent-label">Preço médio</span>
                            <span>${formatarValor(cotacao.preco_medio)}</span>
                        </div>
                        <div class="rent-linha">
                            <span class="rent-label">Valor de mercado</span>
                            <span>${formatarValor(cotacao.valor_atual)}</span>
                        </div>
                        <div class="rent-linha">
                            <span class="rent-label">Ganho / Perda</span>
                            <span class="rent-valor ${classeGanho}">
                                ${sinal}${formatarValor(cotacao.ganho_reais)}
                                (${sinal}${cotacao.ganho_percent}%)
                            </span>
                        </div>
                        ${cotacao.rendimento_mensal_estimado ? `
                        <div class="rent-linha">
                            <span class="rent-label">Rend. mensal estimado</span>
                            <span class="positivo">${formatarValor(cotacao.rendimento_mensal_estimado)}</span>
                        </div>
                        ${cotacao.ultimo_dividendo ? `
                        <div class="rent-linha rent-dividendo">
                            <span class="rent-label">Último dividendo</span>
                            <span>${formatarValor(cotacao.ultimo_dividendo.valor)}/cota
                                em ${formatarData(cotacao.ultimo_dividendo.data)}
                            </span>
                        </div>` : ''}` : ''}
                    </div>
                    <button class="btn-ver-grafico" data-ticker="${a.nome}">📈 Ver evolução</button>
                `;
            } else if (a.tipo === 'renda_variavel' && !temCotacao) {
                htmlRentabilidade = `<p class="cotacao-indisponivel">Cotação não disponível para este ativo</p>`;
            }

            div.innerHTML = `
                <div class="card-ativo-header">
                    <div>
                        <strong>${a.nome}</strong>
                        <span class="badge-tipo ${a.tipo}">
                            ${a.tipo === 'renda_fixa' ? 'Renda Fixa' : 'Renda Variável'}
                        </span>
                    </div>
                    <h3>${formatarValor(a.total_investido)}</h3>
                </div>
                <div class="card-ativo-detalhes">
                    <span>${a.num_aportes} aporte${a.num_aportes > 1 ? 's' : ''}</span>
                    ${a.total_cotas ? `<span>${Number(a.total_cotas)} cotas</span>` : ''}
                    <span>Desde ${formatarData(a.primeiro_aporte)}</span>
                </div>
                ${htmlRentabilidade}
            `;

            // botão de gráfico
            const btnGrafico = div.querySelector('.btn-ver-grafico');
            if (btnGrafico) {
                btnGrafico.addEventListener('click', () => abrirGraficoEvolucao(a.nome));
            }

            // vs CDI para renda variável com cotação
            if (a.tipo === 'renda_variavel' && temCotacao) {
                const rentDiv = div.querySelector('.card-ativo-rentabilidade');
                if (rentDiv) carregarVsCdi(a.nome, rentDiv);
            }

            container.appendChild(div);
        });
    } catch (e) {
        console.error('Erro ao carregar ativos:', e);
    }
}

// ─── Gráfico de evolução ─────────────────────────────────────────────────────

async function abrirGraficoEvolucao(ticker) {
    const bloco = document.getElementById('bloco-grafico-ativo');
    const titulo = document.getElementById('grafico-ativo-titulo');
    const info = document.getElementById('grafico-preco-medio-info');

    titulo.textContent = `Evolução — ${ticker}`;
    bloco.style.display = 'block';
    bloco.scrollIntoView({ behavior: 'smooth', block: 'start' });
    info.textContent = 'Carregando...';

    if (graficoEvolucao) { graficoEvolucao.destroy(); graficoEvolucao = null; }

    try {
        const res = await fetch(`${API}/cotacoes/${ticker}/historico`, { headers: getHeaders() });
        if (!res.ok) {
            info.textContent = 'Histórico não disponível para este ativo.';
            return;
        }

        const { historico, preco_medio, custo_total, total_cotas } = await res.json();

        if (!historico.length) {
            info.textContent = 'Sem dados históricos disponíveis.';
            return;
        }

        const labels = historico.map(p => p.data);
        const precos = historico.map(p => p.fechamento);
        const mediasLinha = labels.map(() => preco_medio);

        const precoAtual = precos[precos.length - 1];
        const variacaoDesdeAporte = preco_medio
            ? parseFloat(((precoAtual - preco_medio) / preco_medio * 100).toFixed(2))
            : null;
        const positivo = variacaoDesdeAporte >= 0;

        info.innerHTML = preco_medio ? `
            Preço médio de compra: <strong>${formatarValor(preco_medio)}</strong> &nbsp;|&nbsp;
            Preço atual: <strong>${formatarValor(precoAtual)}</strong> &nbsp;|&nbsp;
            Variação desde o aporte: <strong class="${positivo ? 'positivo' : 'negativo'}">
                ${positivo ? '+' : ''}${variacaoDesdeAporte}%
            </strong>
            ${total_cotas ? `&nbsp;|&nbsp; ${total_cotas} cotas &nbsp;→&nbsp; Posição: <strong>${formatarValor(total_cotas * precoAtual)}</strong>` : ''}
        ` : '';

        const ctx = document.getElementById('graficoEvolucaoAtivo').getContext('2d');

        graficoEvolucao = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: `${ticker} — Fechamento`,
                        data: precos,
                        borderColor: '#c237c2',
                        backgroundColor: 'rgba(194,55,194,0.08)',
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.3,
                        fill: true
                    },
                    ...(preco_medio ? [{
                        label: `Preço médio — ${formatarValor(preco_medio)}`,
                        data: mediasLinha,
                        borderColor: '#00ff88',
                        borderWidth: 1.5,
                        borderDash: [6, 4],
                        pointRadius: 0,
                        fill: false
                    }] : [])
                ]
            },
            options: {
                responsive: true,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { labels: { color: '#aaa' } },
                    tooltip: {
                        callbacks: {
                            label: ctx => ` ${Number(ctx.raw).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            color: '#666',
                            maxTicksLimit: 8,
                            callback: (_, i) => {
                                const d = labels[i];
                                return d ? d.slice(5).replace('-', '/') : '';
                            }
                        },
                        grid: { color: 'rgba(255,255,255,0.03)' }
                    },
                    y: {
                        ticks: {
                            color: '#888',
                            callback: val => `R$ ${Number(val).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                        },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    }
                }
            }
        });
    } catch (e) {
        console.error('Erro ao carregar gráfico:', e);
        document.getElementById('grafico-preco-medio-info').textContent = 'Erro ao carregar histórico.';
    }
}

// ─── Histórico de aportes ────────────────────────────────────────────────────

async function carregarAportes() {
    try {
        const params = new URLSearchParams();
        if (filtroTipo !== 'todos') params.append('tipo', filtroTipo);

        const res = await fetch(`${API}/investimentos?${params}`, { headers: getHeaders() });
        const aportes = await res.json();

        const container = document.getElementById('lista-aportes');
        container.innerHTML = '';

        if (aportes.length === 0) {
            container.innerHTML = '<p class="inv-vazio">Nenhum aporte registrado.</p>';
            return;
        }

        aportes.forEach(a => {
            const div = document.createElement('div');
            div.className = 'transacao';
            div.dataset.id = a.id;
            div.innerHTML = `
                <div class="transacao-info">
                    <strong>${a.nome}</strong>
                    <span>${formatarData(a.data)}
                        ${a.cotas ? ` — ${Number(a.cotas)} cotas` : ''}
                        — <span class="badge-operacao ${a.operacao}">${a.operacao === 'aporte' ? 'Aporte' : 'Retirada'}</span>
                    </span>
                </div>
                <div style="display:flex; align-items:center; gap:12px;">
                    <div class="transacao-valor ${a.operacao === 'aporte' ? 'receita' : 'despesa'}">
                        ${a.operacao === 'aporte' ? '+' : '-'} ${formatarValor(a.valor)}
                    </div>
                    <button class="btn-deletar-aporte" data-id="${a.id}">✕</button>
                </div>
            `;
            div.querySelector('.btn-deletar-aporte').addEventListener('click', async () => {
                div.classList.add('saindo');
                await new Promise(r => setTimeout(r, 400));
                await fetch(`${API}/investimentos/${a.id}`, { method: 'DELETE', headers: getHeaders() });
                await atualizarTudo();
            });

            container.appendChild(div);
        });
    } catch (e) {
        console.error('Erro ao carregar aportes:', e);
    }
}

// ─── Renda passiva estimada (#7) ─────────────────────────────────────────────

async function carregarRendaPassiva() {
    const bloco = document.getElementById('bloco-renda-passiva');
    if (!bloco) return;
    try {
        const res = await fetch(`${API}/cotacoes/renda-passiva`, { headers: getHeaders() });
        if (!res.ok) return;
        const { ativos, total_mensal, total_anual } = await res.json();

        if (!ativos.length) { bloco.style.display = 'none'; return; }

        bloco.style.display = 'block';
        document.getElementById('rp-mensal').textContent = formatarValor(total_mensal);
        document.getElementById('rp-anual').textContent = formatarValor(total_anual);

        const tbody = document.getElementById('rp-tabela-body');
        tbody.innerHTML = '';
        ativos.forEach(a => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${a.ticker}</td>
                <td>${a.cotas}</td>
                <td>${a.ultimo_dividendo ? formatarValor(a.ultimo_dividendo) : '—'}</td>
                <td class="positivo">${formatarValor(a.mensal)}</td>
                <td class="positivo">${formatarValor(a.anual)}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (e) {
        console.error('Erro ao carregar renda passiva:', e);
    }
}

// ─── Rentabilidade vs CDI nos cards (#8) ─────────────────────────────────────

async function carregarVsCdi(ticker, container) {
    try {
        const res = await fetch(`${API}/cotacoes/${ticker}/vs-cdi`, { headers: getHeaders() });
        if (!res.ok) return;
        const d = await res.json();
        if (d.rentabilidade_cdi === null) return;

        const positivo = d.acima_do_cdi;
        const sinal = d.diferenca_pp >= 0 ? '+' : '';
        const classe = positivo ? 'positivo' : 'negativo';

        const linha = document.createElement('div');
        linha.className = 'rent-linha';
        linha.innerHTML = `
            <span class="rent-label">Vs. CDI (desde o aporte)</span>
            <span class="${classe}">${sinal}${d.diferenca_pp?.toFixed(2)}pp ${positivo ? 'acima' : 'abaixo'}</span>
        `;
        container.appendChild(linha);
    } catch {}
}

// ─── Rebalanceamento (#6) ────────────────────────────────────────────────────

async function carregarRebalanceamento() {
    const bloco = document.getElementById('bloco-rebalanceamento');
    if (!bloco) return;
    try {
        const res = await fetch(`${API}/alocacoes/rebalanceamento`, { headers: getHeaders() });
        if (!res.ok) return;
        const { resultado, total_patrimonio } = await res.json();

        const tbody = document.getElementById('rebalan-tabela-body');
        const totalEl = document.getElementById('rebalan-patrimonio');
        if (totalEl) totalEl.textContent = formatarValor(total_patrimonio);

        tbody.innerHTML = '';
        if (!resultado.length) {
            bloco.querySelector('.rebalan-vazio').style.display = 'block';
            return;
        }
        bloco.querySelector('.rebalan-vazio').style.display = 'none';

        resultado.forEach(r => {
            const tr = document.createElement('tr');
            const classeAcao = r.acao === 'ok' ? 'acao-ok' : r.acao === 'comprar' ? 'acao-comprar' : 'acao-vender';
            const sinal = r.diferenca_reais >= 0 ? '+' : '';
            tr.innerHTML = `
                <td>${r.ativo}</td>
                <td>${r.percentual_alvo}%</td>
                <td>${r.percentual_atual}%</td>
                <td>${formatarValor(r.valor_atual)}</td>
                <td>${sinal}${formatarValor(r.diferenca_reais)}</td>
                <td><span class="badge-acao ${classeAcao}">${r.acao}</span></td>
                <td><button class="btn-del-alvo" data-id="${r.id}">✕</button></td>
            `;
            tr.querySelector('.btn-del-alvo').addEventListener('click', async () => {
                await fetch(`${API}/alocacoes/${r.id}`, { method: 'DELETE', headers: getHeaders() });
                await carregarRebalanceamento();
            });
            tbody.appendChild(tr);
        });
    } catch (e) {
        console.error('Erro ao carregar rebalanceamento:', e);
    }
}

