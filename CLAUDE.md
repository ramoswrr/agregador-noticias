# Agregador de Notícias com resumo por IA

API REST que importa notícias de feeds RSS, guarda os artigos e gera resumos com
o Gemini. As features são definidas pelas specs em `specs/`, que são cumulativas;
implemente apenas o que a spec atual pedir.

## Stack

- Node.js 20.12+ (ES modules)
- Express 5
- SQLite via `better-sqlite3` 12 (a versão 13 exige Node 22+)
- `rss-parser`
- SDK do Gemini para JS (`@google/genai` 2.x; a versão 3 exige Node 22+)
- Modelo: `gemini-4-hydrogen` (Interactions API, nível gratuito)

> **Observação:** trocamos a API do Claude (`@anthropic-ai/sdk`,
> `ANTHROPIC_API_KEY`) pela API do Gemini.

## Como rodar

No PowerShell, na raiz do projeto:

```powershell
npm install
Copy-Item .env.example .env              # só na primeira vez; depois preencha a chave
npm run dev                              # ou: npm start
```

Servidor em http://localhost:3000 (porta configurável pela variável `PORT`).

## Estrutura de pastas

```
src/
  server.js     # inicializa o banco e sobe o servidor
  app.js        # app Express, 404 e tratamento de erros
  env.js        # carrega o .env
  errors.js     # ValidationError (422) e NotFoundError (404)
  db/           # acesso a dados
  routes/       # rotas da API
  services/     # RSS, resumo por IA e demais regras
specs/          # specs das features
docs/           # material de apoio
noticias.db     # banco local, criado na inicialização (fora do git)
```

## Convenções

- Datas em formato ISO `YYYY-MM-DD`.
- Erros de validação retornam HTTP 422 no formato `{ "erro": "<mensagem>" }`.
- Recurso inexistente retorna HTTP 404, no mesmo formato.
- A chave da API vem SEMPRE da variável de ambiente `GEMINI_API_KEY`; nunca
  hardcoded nem versionada. Não definir `GOOGLE_API_KEY`, que teria prioridade no SDK.
- Em desenvolvimento a chave fica no `.env` (fora do Git). Nunca ler, exibir ou
  registrar em log o `.env` nem a chave. Ver `docs/decisao-chave-api.md`.
- Banco SQLite em arquivo local (`noticias.db`), criado na inicialização.
- Código organizado em módulos: rotas, serviços e acesso a dados.

## Decisões

### Leitura de feeds (Aula 1)

- O feed é baixado com `fetch` (descompacta gzip), limite de 10 s, e só depois
  interpretado pelo `rss-parser`. Não usar `parser.parseURL`.
- Só `http` e `https`. URL inválida, fora do ar ou não-RSS retorna 422.
- `data_publicacao` é gravada a partir do horário UTC; item sem data fica `null`,
  no fim da lista. Item sem `link` é ignorado.

### Fontes e atualização (Aula 2)

- Nome da fonte: título do feed; sem título, o domínio da URL.
- A URL é gravada normalizada, e é por ela que se detecta duplicata (422).
- `POST /fontes` interpreta o feed antes de salvar e não importa artigos; a
  importação é feita por `POST /atualizar`.
- `POST /atualizar` lê as fontes em paralelo. Um erro em uma fonte é registrado no
  log e não interrompe as demais.
- `DELETE /fontes/:id` retorna 204. Os artigos são mantidos, com `fonte_id` `null`.
- Artigo já salvo sem fonte é associado a ela na atualização, sem contar como novo.
- `POST /feeds/importar` continua disponível e grava artigos sem `fonte_id`.
- Colunas novas são acrescentadas na inicialização, sem apagar dados.

## Pendências

- Antes do deploy, bloquear endereços internos (ex.: `localhost`) como fonte.
