# 💰 Finanças Pessoais

Sistema completo de controle financeiro pessoal — dashboard, extrato, investimentos, notificações inteligentes e muito mais.

---

## ✨ Funcionalidades

### Dashboard
- Resumo mensal: saldo, receitas, despesas e total investido
- Previsão de saldo com base nas recorrências ativas
- Gráfico de fluxo financeiro por mês (receitas vs despesas)
- Gráfico de pizza de gastos e receitas por categoria
- Cadastro e gerenciamento de transações
- Cadastro e gerenciamento de categorias (com soft delete)
- Orçamento por categoria com barra de progresso (verde / amarelo / vermelho)
- Recorrências mensais: lança automaticamente ao abrir o app no início do mês

### Extrato
- Lista de transações com paginação (50 por página)
- Filtro por tipo (receita/despesa) e por categoria
- Resumo de receitas, despesas e saldo com variação percentual vs. mês anterior (↑↓)
- Edição e exclusão de transações via modal
- Exportar extrato em **CSV** ou **PDF** respeitando os filtros ativos

### Investimentos
- Registro de aportes e retiradas em renda fixa e renda variável
- Cotação em tempo real via Brapi (renda variável)
- Rentabilidade por ativo: ganho/perda em R$ e %, variação do dia
- Gráfico de evolução histórica de preços desde o primeiro aporte (Yahoo Finance)
- Rentabilidade comparada ao CDI acumulado desde o aporte (`+2,3pp acima`)
- Resumo da carteira: valor de mercado vs. custo total
- Renda passiva estimada: total mensal e anual por FII/ativo com base no último dividendo
- Meta de alocação: define % alvo por ativo e vê exatamente quanto comprar ou vender
- CDI atual (BCB) + simulador de renda fixa

### Notificações
- Alertas automáticos de saldo negativo
- Alertas de despesas maiores que receitas
- Alertas de concentração de carteira
- Metas mensais por categoria, economia, receita e investimento total
- Badge no menu com contagem de não lidas

### Pesquisa Global
- Busca simultânea em transações, investimentos e categorias
- Por texto, por valor (margem de 10%) ou por data (`dd/mm/aaaa` / `aaaa-mm-dd`)

### Configurações e Segurança
- Autenticação por senha armazenada no banco de dados
- Senha padrão: **`123456`** (pode ser alterada a qualquer momento pela tela de Configurações)
- A alteração exige confirmação da senha atual — sem reiniciar o servidor

### UI e Acessibilidade
- Tema claro / escuro com persistência no `localStorage`
- Layout responsivo para mobile (breakpoints em 480, 600, 768 e 900px)
- PWA instalável no celular e no PC (manifest + service worker com cache offline)

---

## 🛠️ Tecnologias

### Frontend
- HTML5, CSS3 e JavaScript puro (ES Modules)
- Chart.js para gráficos
- SPA com carregamento dinâmico de páginas
- Service Worker para cache offline (PWA)

### Backend
- Node.js com Express 5
- MySQL com `mysql2`
- `pdfkit` para geração de PDF
- `dotenv` para variáveis de ambiente

### APIs Externas
| Serviço | Uso |
|---------|-----|
| [Brapi](https://brapi.dev) | Cotação atual de ativos da B3 |
| [Yahoo Finance](https://query1.finance.yahoo.com) | Histórico de preços e dividendos |
| [BCB (série 12)](https://api.bcb.gov.br) | Taxa CDI diária |

---

## 📁 Estrutura do Projeto

```
financas-pessoais/
├── back/
│   └── src/
│       ├── controllers/
│       │   ├── alocacoesController.js
│       │   ├── buscaController.js
│       │   ├── categoriasController.js
│       │   ├── configController.js
│       │   ├── cotacoesController.js
│       │   ├── investimentosController.js
│       │   ├── metasController.js
│       │   ├── notificacoesController.js
│       │   ├── recorrenciasController.js
│       │   └── transacoesController.js
│       ├── database/
│       │   ├── connection.js
│       │   └── schema.sql
│       ├── middleware/
│       │   └── auth.js
│       ├── routes/
│       │   ├── alocacoes.js
│       │   ├── busca.js
│       │   ├── categorias.js
│       │   ├── config.js
│       │   ├── cotacoes.js
│       │   ├── investimentos.js
│       │   ├── metas.js
│       │   ├── notificacoes.js
│       │   ├── recorrencias.js
│       │   └── transacoes.js
│       └── server.js
└── front/
    ├── assets/images/
    ├── manifest.json
    ├── sw.js
    ├── index.html
    ├── pages/
    │   ├── config.html
    │   ├── dashboard.html
    │   ├── extrato.html
    │   ├── investimentos.html
    │   ├── login.html
    │   └── notificacoes.html
    ├── scripts/
    │   ├── main.js
    │   ├── pages/
    │   │   ├── config.js
    │   │   ├── dashboard.js
    │   │   ├── extrato.js
    │   │   ├── investimentos.js
    │   │   └── notificacoes.js
    │   └── services/
    │       ├── auth.js
    │       ├── busca.js
    │       ├── categorias.js
    │       ├── config.js
    │       ├── graficos.js
    │       ├── modal.js
    │       ├── notificacoes.js
    │       ├── periodo.js
    │       ├── tema.js
    │       └── utils.js
    └── styles/
        ├── geral.css
        ├── layout/
        │   ├── busca.css
        │   ├── header.css
        │   └── main.css
        └── pages/
            ├── config.css
            ├── dashboard.css
            ├── extrato.css
            ├── investimentos.css
            └── notificacoes.css
```

---

## 🚀 Como rodar

### Pré-requisitos
- Node.js 18+
- MySQL 8+

### 1. Clone o repositório

```bash
git clone https://github.com/metelrzx/financas-pessoais.git
cd financas-pessoais
```

### 2. Configure o banco de dados

```bash
mysql -u root -p < back/src/database/schema.sql
```

### 3. Configure as variáveis de ambiente

Crie `back/.env` (o arquivo `.env` já está no `.gitignore`):

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=sua_senha_mysql
DB_NAME=financas

# Token da Brapi (opcional — deixe vazio para usar o plano gratuito)
BRAPI_TOKEN=
```

> A senha de acesso ao app não vai mais no `.env`. Ela é criada automaticamente no banco na primeira inicialização com o valor padrão **`123456`**.

### 4. Instale as dependências e suba o servidor

```bash
cd back
npm install
node src/server.js
```

O servidor roda em `http://localhost:3000`. Na primeira inicialização, as migrations são executadas automaticamente (cria tabelas de recorrências, alocações e configuração de senha).

### 5. Abra o frontend

Sirva a pasta `front/` com qualquer servidor local. Com o Live Server do VS Code, abra `front/index.html`. Com Python:

```bash
cd front
python -m http.server 5501
```

### 6. Primeiro acesso

A senha padrão é **`123456`**. Para alterá-la, acesse **Configurações** no menu lateral.

---

## 🔐 Autenticação

Todas as rotas da API exigem o header `x-app-password` com a senha atual. A senha é armazenada na tabela `config` do banco de dados. O middleware faz cache dela por 5 minutos para não impactar a performance.

Para alterar a senha via API diretamente:

```http
PUT /api/config/senha
Content-Type: application/json
x-app-password: 123456

{
  "senha_atual": "123456",
  "senha_nova": "minhaSenhaForte"
}
```

---

## 📡 API — Endpoints

### Transações

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/transacoes?ano=&mes=&limite=&offset=` | Lista com paginação |
| GET | `/api/transacoes/total?ano=&mes=` | Total de registros (para paginação) |
| GET | `/api/transacoes/resumo?ano=&mes=` | Resumo do mês |
| GET | `/api/transacoes/resumo-comparativo?ano=&mes=` | Resumo com variação vs. mês anterior |
| GET | `/api/transacoes/fluxo?ano=` | Fluxo mensal do ano |
| GET | `/api/transacoes/categorias-gastos?ano=&mes=` | Gastos por categoria |
| GET | `/api/transacoes/receitas-categorias?ano=&mes=` | Receitas por categoria |
| GET | `/api/transacoes/exportar-csv?ano=&mes=` | Download do extrato em CSV |
| GET | `/api/transacoes/exportar-pdf?ano=&mes=` | Download do extrato em PDF |
| POST | `/api/transacoes` | Cria transação |
| PUT | `/api/transacoes/:id` | Edita transação |
| DELETE | `/api/transacoes/:id` | Remove transação |

### Categorias

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/categorias` | Lista categorias ativas |
| POST | `/api/categorias` | Cria categoria |
| DELETE | `/api/categorias/:id` | Desativa (soft delete) |

### Investimentos

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/investimentos` | Lista aportes/retiradas |
| GET | `/api/investimentos/resumo` | Resumo por ativo |
| GET | `/api/investimentos/total` | Total geral investido |
| POST | `/api/investimentos` | Registra aporte ou retirada |
| DELETE | `/api/investimentos/:id` | Remove registro |

### Cotações e Carteira

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/cotacoes` | Cotação atual + ganho/perda de cada ativo |
| GET | `/api/cotacoes/cdi` | CDI atual (BCB) + simulador opcional |
| GET | `/api/cotacoes/resumo-carteira` | Valor de mercado vs. custo total |
| GET | `/api/cotacoes/renda-passiva` | Projeção de renda passiva (dividendos × cotas × 12) |
| GET | `/api/cotacoes/:ticker/historico` | Histórico de preços diários |
| GET | `/api/cotacoes/:ticker/vs-cdi` | Rentabilidade do ativo vs. CDI acumulado |

### Recorrências

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/recorrencias` | Lista recorrências ativas |
| POST | `/api/recorrencias` | Cria template de recorrência |
| PATCH | `/api/recorrencias/:id/toggle` | Ativa / desativa |
| DELETE | `/api/recorrencias/:id` | Remove |
| POST | `/api/recorrencias/processar?ano=&mes=` | Lança recorrências do mês (idempotente) |
| GET | `/api/recorrencias/previsao?ano=&mes=` | Previsão de saldo no fim do mês |

### Metas e Orçamentos

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/metas?ano=&mes=` | Lista metas do mês |
| GET | `/api/metas/progresso?ano=&mes=` | Progresso dos orçamentos por categoria |
| POST | `/api/metas` | Cria meta |
| PUT | `/api/metas/:id` | Edita meta |
| DELETE | `/api/metas/:id` | Remove meta |

### Alocações (Rebalanceamento)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/alocacoes` | Lista metas de alocação |
| GET | `/api/alocacoes/rebalanceamento` | Calcula diferença atual vs. alvo |
| POST | `/api/alocacoes` | Define ou atualiza % alvo de um ativo |
| DELETE | `/api/alocacoes/:id` | Remove meta de alocação |

### Notificações

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/notificacoes?ano=&mes=` | Lista notificações do mês |
| GET | `/api/notificacoes/gerar?ano=&mes=` | Gera e retorna notificações |
| PATCH | `/api/notificacoes/:id/lida` | Marca como lida |
| PATCH | `/api/notificacoes/:id/toggle-lida` | Alterna lida/não lida |
| PATCH | `/api/notificacoes/todas/lidas` | Marca todas como lidas |

### Pesquisa e Configuração

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/busca?q=` | Pesquisa global |
| GET | `/api/config/senha` | Verifica se a senha é válida (retorna `{ ok: true }`) |
| PUT | `/api/config/senha` | Altera a senha de acesso |

---

## 📄 Licença

MIT — veja o arquivo [LICENSE](LICENSE) para mais detalhes.
