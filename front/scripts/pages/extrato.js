import { inicializarModal, abrirModal } from '../services/modal.js';
import { inicializarCalendario, getPeriodo, onPeriodoMudou, removerListeners } from '../services/periodo.js';
import { formatarData, formatarValor } from '../services/utils.js';
import { verificarBadgeNotificacoes } from '../services/notificacoes.js';
import { API } from '../services/config.js';
import { getHeaders } from '../services/auth.js';

let filtroTipo = 'todos';
let filtroCategoria = 'todos';
let paginaAtual = 0;
const POR_PAGINA = 50;

export async function inicializarExtrato(cleanupFunctions) {
    console.log('Extrato carregado');

    removerListeners();
    inicializarModal();

    // usa um container diferente para não conflitar com o do dashboard
    inicializarCalendario('seletor-periodo-extrato');

    await atualizarExtrato();
    await popularFiltroCategoria();

    onPeriodoMudou(async () => {
        paginaAtual = 0;
        await atualizarExtrato();
    });
    cleanupFunctions.push(() => removerListeners());

    // filtros de tipo
    document.querySelectorAll('.filtro-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filtro-btn').forEach(b => b.classList.remove('ativo'));
            btn.classList.add('ativo');
            filtroTipo = btn.dataset.tipo;
            paginaAtual = 0;
            atualizarExtrato();
        });
    });

    // filtro de categoria
    document.getElementById('filtro-categoria').addEventListener('change', (e) => {
        filtroCategoria = e.target.value;
        paginaAtual = 0;
        atualizarExtrato();
    });

    // exportação
    document.getElementById('btn-exportar-csv').addEventListener('click', () => exportar('csv'));
    document.getElementById('btn-exportar-pdf').addEventListener('click', () => exportar('pdf'));
}

async function atualizarExtrato() {
    const { ano, mes } = getPeriodo();
    await carregarResumoComparativo(ano, mes);
    await carregarTransacoes(ano, mes);
    await verificarBadgeNotificacoes();
}

async function carregarResumoComparativo(ano, mes) {
    try {
        const res = await fetch(`${API}/transacoes/resumo-comparativo?ano=${ano}&mes=${mes}`, { headers: getHeaders() });
        const data = await res.json();

        const { atual, variacao } = data;

        document.getElementById('ext-receitas').textContent = formatarValor(atual.receitas);
        document.getElementById('ext-despesas').textContent = formatarValor(atual.despesas);
        document.getElementById('ext-saldo').textContent = formatarValor(atual.saldo);
        document.getElementById('ext-saldo').style.color = atual.saldo >= 0 ? '#00ff88' : '#ff4d6d';

        renderizarVariacao('ext-receitas-var', variacao.receitas, 'receita');
        renderizarVariacao('ext-despesas-var', variacao.despesas, 'despesa');
        renderizarVariacao('ext-saldo-var', variacao.saldo, 'saldo');
    } catch (e) {
        console.error('Erro ao carregar resumo comparativo:', e);
    }
}

function renderizarVariacao(elementId, percentual, tipo) {
    const el = document.getElementById(elementId);
    if (!el) return;

    if (percentual === null || percentual === undefined) {
        el.textContent = '';
        return;
    }

    const abs = Math.abs(percentual).toFixed(1);
    const subiu = percentual > 0;
    const seta = subiu ? '↑' : '↓';

    // receita subindo = verde, despesa subindo = vermelho, saldo subindo = verde
    let cor;
    if (tipo === 'despesa') {
        cor = subiu ? '#ff4d6d' : '#00ff88';
    } else {
        cor = subiu ? '#00ff88' : '#ff4d6d';
    }

    el.textContent = `${seta} ${abs}% vs mês anterior`;
    el.style.color = cor;
}

function exportar(formato) {
    const { ano, mes } = getPeriodo();
    const params = new URLSearchParams({ ano, mes, formato });
    if (filtroTipo !== 'todos') params.append('tipo', filtroTipo);
    if (filtroCategoria !== 'todos') params.append('categoria', filtroCategoria);

    const endpoint = formato === 'csv' ? 'exportar-csv' : 'exportar-pdf';
    const senha = sessionStorage.getItem('app_password') || '';
    // Para download, usa um link com o header x-app-password via fetch+blob
    fetch(`${API}/transacoes/${endpoint}?${params}`, { headers: getHeaders() })
        .then(res => res.blob())
        .then(blob => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `extrato-${mes.toString().padStart(2,'0')}-${ano}.${formato}`;
            a.click();
            URL.revokeObjectURL(url);
        })
        .catch(e => console.error('Erro ao exportar:', e));
}

async function carregarTransacoes(ano, mes) {
    try {
        const params = new URLSearchParams({ ano, mes, limite: POR_PAGINA, offset: paginaAtual * POR_PAGINA });
        if (filtroTipo !== 'todos') params.append('tipo', filtroTipo);
        if (filtroCategoria !== 'todos') params.append('categoria', filtroCategoria);

        const totalParams = new URLSearchParams({ ano, mes });
        if (filtroTipo !== 'todos') totalParams.append('tipo', filtroTipo);
        if (filtroCategoria !== 'todos') totalParams.append('categoria', filtroCategoria);

        const [res, resTotal] = await Promise.all([
            fetch(`${API}/transacoes?${params}`, { headers: getHeaders() }),
            fetch(`${API}/transacoes/total?${totalParams}`, { headers: getHeaders() })
        ]);

        const transacoes = await res.json();
        const { total } = await resTotal.json();
        const totalPaginas = Math.ceil(total / POR_PAGINA);

        const container = document.getElementById('lista-extrato');
        const contador = document.getElementById('ext-contador');
        contador.textContent = `${total} transaç${total === 1 ? 'ão' : 'ões'}`;
        container.innerHTML = '';

        if (total === 0) {
            container.innerHTML = '<p class="extrato-vazio">Nenhuma transação encontrada.</p>';
            renderizarPaginacao(0, 0);
            return;
        }

        transacoes.forEach(t => {
            const div = document.createElement('div');
            div.className = 'transacao';
            div.dataset.id = t.id;
            const dataEdicao = t.data_edicao
                ? ` <span class="data-edicao">(editado em ${formatarData(t.data_edicao)})</span>`
                : '';
            div.innerHTML = `
                <div class="transacao-info">
                    <strong>${t.categoria}</strong>
                    <span>${formatarData(t.data)}${dataEdicao}</span>
                    ${t.descricao ? `<span class="transacao-descricao">${t.descricao}</span>` : ''}
                </div>
                <div class="transacao-valor ${t.tipo}">
                    ${t.tipo === 'receita' ? '+' : '-'} ${formatarValor(t.valor)}
                </div>
            `;
            div.addEventListener('click', () => abrirModal(t, {
                onSalvar: atualizarExtrato,
                onDeletar: atualizarExtrato
            }));
            container.appendChild(div);
        });

        renderizarPaginacao(paginaAtual, totalPaginas);
    } catch (e) {
        console.error('Erro ao carregar transações:', e);
    }
}

function renderizarPaginacao(pagina, totalPaginas) {
    let wrap = document.getElementById('extrato-paginacao');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'extrato-paginacao';
        wrap.className = 'extrato-paginacao';
        document.getElementById('lista-extrato').insertAdjacentElement('afterend', wrap);
    }
    wrap.innerHTML = '';

    if (totalPaginas <= 1) return;

    const btnAnterior = document.createElement('button');
    btnAnterior.textContent = '← Anterior';
    btnAnterior.disabled = pagina === 0;
    btnAnterior.addEventListener('click', () => {
        paginaAtual--;
        atualizarExtrato();
        document.querySelector('.extrato').scrollIntoView({ behavior: 'smooth' });
    });

    const info = document.createElement('span');
    info.textContent = `Página ${pagina + 1} de ${totalPaginas}`;

    const btnProxima = document.createElement('button');
    btnProxima.textContent = 'Próxima →';
    btnProxima.disabled = pagina >= totalPaginas - 1;
    btnProxima.addEventListener('click', () => {
        paginaAtual++;
        atualizarExtrato();
        document.querySelector('.extrato').scrollIntoView({ behavior: 'smooth' });
    });

    wrap.appendChild(btnAnterior);
    wrap.appendChild(info);
    wrap.appendChild(btnProxima);
}

async function popularFiltroCategoria() {
    try {
        const res = await fetch(`${API}/categorias`, { headers: getHeaders() });
        const categorias = await res.json();
        const select = document.getElementById('filtro-categoria');
        categorias.forEach(c => {
            const option = document.createElement('option');
            option.value = c.nome;
            option.textContent = c.nome;
            select.appendChild(option);
        });
    } catch (e) {
        console.error('Erro ao carregar categorias:', e);
    }
}
