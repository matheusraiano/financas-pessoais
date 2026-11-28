export function inicializarTema() {
    const salvo = localStorage.getItem('tema') || 'escuro';
    document.body.dataset.tema = salvo;
    atualizarIcone(salvo);
}

export function toggleTema() {
    const atual = document.body.dataset.tema || 'escuro';
    const novo = atual === 'escuro' ? 'claro' : 'escuro';
    document.body.dataset.tema = novo;
    localStorage.setItem('tema', novo);
    atualizarIcone(novo);
}

function atualizarIcone(tema) {
    const btn = document.getElementById('btn-tema');
    if (btn) btn.textContent = tema === 'escuro' ? '☀️' : '🌙';
}
