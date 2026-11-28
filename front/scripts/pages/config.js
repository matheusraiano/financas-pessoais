import { API } from '../services/config.js';
import { getHeaders, setSenha } from '../services/auth.js';

export function inicializarConfig() {
    const form = document.getElementById('form-alterar-senha');
    const erroEl = document.getElementById('cfg-erro');
    const okEl = document.getElementById('cfg-ok');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        erroEl.style.display = 'none';
        okEl.style.display = 'none';

        const senhaAtual = document.getElementById('cfg-senha-atual').value;
        const senhaNova = document.getElementById('cfg-senha-nova').value;
        const senhaConfirmar = document.getElementById('cfg-senha-confirmar').value;
        const btn = document.getElementById('cfg-btn-salvar');

        if (senhaNova !== senhaConfirmar) {
            erroEl.textContent = 'A nova senha e a confirmação não coincidem.';
            erroEl.style.display = 'block';
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Salvando...';

        try {
            const res = await fetch(`${API}/config/senha`, {
                method: 'PUT',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ senha_atual: senhaAtual, senha_nova: senhaNova })
            });

            const data = await res.json();

            if (!res.ok) {
                erroEl.textContent = data.erro || 'Erro ao alterar senha.';
                erroEl.style.display = 'block';
            } else {
                // Atualiza a senha na sessão para não deslogar o usuário
                setSenha(senhaNova);
                okEl.style.display = 'block';
                form.reset();
            }
        } catch {
            erroEl.textContent = 'Erro de conexão com o servidor.';
            erroEl.style.display = 'block';
        }

        btn.disabled = false;
        btn.textContent = 'Salvar nova senha';
    });
}
