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
- Modelo: `gemini-3.5-flash-lite` (Interactions API, nível gratuito)

> **Observação:** trocamos a API do Claude (`@anthropic-ai/sdk`,
> `ANTHROPIC_API_KEY`) pela API do Gemini.

## Como rodar

No PowerShell, na raiz do projeto:

```powershell
npm install
Copy-Item .env.example .env              # só na primeira vez; depois preencha a chave
npm run dev                              # ou: npm start
npm test                                 # testes (exige Node 20.19+)
```

Servidor em http://localhost:3000 (porta configurável pela variável `PORT`).

## Estrutura de pastas

```
src/
  server.js     # inicializa o banco e sobe o servidor
  app.js        # app Express, 404 e tratamento de erros
  env.js        # carrega o .env
  errors.js     # ValidationError (422), NotFoundError (404) e AiError (502)
  db/           # acesso a dados
  routes/       # rotas da API
  services/     # RSS, resumo por IA e demais regras
tests/          # testes (Vitest e supertest)
specs/          # specs das features
docs/           # material de apoio
public/         # dashboard (HTML, CSS e JS)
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

### Resumo por IA (Aula 3)

- Sob demanda, em `GET /artigos/:id/resumo`; nada é resumido na importação.
- Modelo `gemini-3.5-flash-lite` por padrão, trocável pela variável `GEMINI_MODEL`.
  Substituiu o `gemini-4-hydrogen`, que levou 74 s em uma chamada medida, acima do
  limite de 20 s; o `flash-lite` levou 1,2 s com o mesmo artigo.
- Chamada com `thinking_level: 'low'`, `max_output_tokens: 1024` (inclui os tokens
  de raciocínio) e `store: false`.
- Envio limitado ao título e aos primeiros 4.000 caracteres do conteúdo.
- Prompt: resumo em português, 2 a 3 frases, sem inventar fatos; o texto do artigo
  é tratado como dado, nunca como instrução.
- Cache na coluna `artigo.resumo`. Grava só se `status` for `completed` e o texto
  não for vazio.
- Falha (erro, tempo limite de 20 s, resposta incompleta ou chave ausente): HTTP 502
  com `{ "erro": "<mensagem>" }`, sem gravar nada; no máximo 1 nova tentativa.
- Pedidos simultâneos do mesmo artigo compartilham uma única chamada.
- No nível gratuito o Google usa o conteúdo enviado para melhorar os produtos:
  enviar apenas texto público de notícias, nunca dados pessoais.

- Resposta de sucesso: `{ "id": <n>, "resumo": "<texto>" }`. Id inexistente ou não
  numérico retorna 404. `GET /artigos` inclui `resumo` (`null` até ser gerado).
- A chave vem só de `GEMINI_API_KEY` (lida em `src/services/gemini.js`); ela
  substituiu a `ANTHROPIC_API_KEY`. Sem a chave, o servidor sobe e só o resumo falha.
- Para simular a IA sem gastar cota, apontar `GOOGLE_GEMINI_BASE_URL` para um
  servidor local, com uma chave falsa.

### Classificação por tema (Aula 4)

- Por **palavras-chave**, sem chamada de IA: custo zero, mesmo resultado a cada
  execução e testável sem simulação.
- Temas, na ordem de desempate: `tecnologia`, `economia`, `esportes`, `politica`,
  `ciencia`, `saude`, `cultura`, `sociedade`, `mundo` e `outros` (quando nenhuma
  palavra casar, para nenhum artigo ficar sem tema). Ao mudar a lista, atualizar
  também `TEMAS` em `public/dashboard.js`.
- Comparação por palavra inteira, sem diferenciar maiúsculas nem acentos. O título
  vale 2 pontos e o conteúdo 1; no empate, vale a ordem da lista de temas.
- As palavras ficam em `src/services/temas.js`.
- `POST /classificar` só classifica artigos sem tema; mudar as palavras não
  reclassifica os antigos.

### Filtros de `GET /artigos` (Aula 4)

- `tema`, `fonte`, `data_inicio` e `data_fim`, opcionais e combinados por E.
- `fonte` é o nome da fonte, sem diferenciar maiúsculas em letras sem acento; fonte
  desconhecida retorna lista vazia.
- O período inclui as duas datas e exclui artigos sem data.
- 422 para tema fora da lista, data inválida, período invertido, valor vazio ou
  repetido e parâmetro desconhecido.
- SQL sempre com parâmetros vinculados. O único trecho interpolado é o `WHERE`,
  montado com as condições fixas de `CONDICOES` (`src/db/artigos.js`); valores do
  usuário nunca entram no texto do SQL.
- `POST /classificar` retorna `{ "classificados": <n> }`.

### Digest (Aula 5)

- `GET /digest?data=YYYY-MM-DD[&tema=]`; `data` é obrigatória.
- O dia segue `data_publicacao` (UTC). Dia sem artigos retorna lista vazia.
- Resumos que faltam são gerados na hora, 3 por vez, no máximo 20 por chamada.
  Os demais, e os que falharem, vêm com `resumo: null`.
- Quem já falhou vai para o fim da fila (memória do processo), para não bloquear os
  outros. Depois de 60 s nenhuma chamada nova é iniciada.
- Só falhas da IA viram `resumo: null`; outros erros (ex.: banco) retornam 500.
- O filtro `tema` só enxerga artigos já classificados: rodar `POST /classificar` antes.

### Testes (Aula 5)

- `npm test` roda o Vitest 4.1.12+ (o 5 exige Node 22.12+; versões anteriores à
  4.1.12 têm vulnerabilidades conhecidas) com supertest.
- O SDK `@google/genai` é sempre simulado (`tests/setup.js`); os feeds são servidos
  localmente e o banco é temporário (variável `DB_PATH`). Nunca chamar a API real.
- Estratégia de mock: `vi.mock('@google/genai')` troca o cliente, e cada teste
  controla a resposta por `globalThis.iaFalsa` (sucesso por padrão; usar
  `mockRejectedValueOnce` ou `mockImplementationOnce` para simular falhas).
- Cada arquivo `tests/*.test.js` usa seu próprio banco; utilitários em `tests/apoio.js`.
- Os testes bloqueiam `fetch` fora de `127.0.0.1` e se recusam a apagar um banco
  que não esteja na pasta temporária.

### Favoritos e dashboard (Aula 6)

- `POST` e `DELETE /artigos/:id/favoritar`; `GET /favoritos`.
- Dashboard em `/` e `/dashboard`. Abrir a página não chama a IA.
- Texto de feed só via `textContent`; só links `http`/`https`; CSP `default-src 'self'`.
- Gráfico de notícias por tema (Chart.js 4.6.4 via CDN, com `integrity`), contado no
  navegador, com tabela equivalente. Ao trocar a versão, atualizar a URL em
  `public/index.html` e `src/app.js` e recalcular o hash.

### Senha e rede (Aula 6)

- `APP_TOKEN` protege toda escrita, o resumo e o digest (`Authorization: Bearer`).
  A leitura é aberta. Sem `APP_TOKEN` tudo é liberado, exceto em produção
  (`NODE_ENV=production`), onde o servidor não sobe.
- Rotas novas que usem a IA devem receber `exigirSenha`.
- Feeds em endereços internos são bloqueados, inclusive por redirecionamento.
  `PERMITIR_REDE_INTERNA=1` libera (usado só nos testes).

### Deploy

Usar o `Dockerfile` em uma hospedagem com HTTPS e disco persistente em `/app/data`
(sem o disco, os dados somem a cada reinício).

Variáveis de ambiente, cadastradas no cofre da hospedagem e nunca no código:

| Variável | Obrigatória | Para quê |
|---|---|---|
| `GEMINI_API_KEY` | para resumo e digest | chave nova, diferente da local |
| `APP_TOKEN` | sim (sem ela o servidor não sobe) | senha longa e aleatória |
| `PORT` | não (3000) | em geral definida pela hospedagem |
| `DB_PATH` | não (`/app/data/noticias.db`) | arquivo do banco |
| `GEMINI_MODEL` | não | troca o modelo |

Não definir em produção `PERMITIR_REDE_INTERNA` nem `GOOGLE_API_KEY`.

Gerar uma senha: `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`

Testar a imagem na própria máquina (as variáveis em `.env.production`, fora do Git):

```powershell
docker build -t agregador-noticias .
docker run -d --name agregador --env-file .env.production -p 127.0.0.1:3000:3000 -v agregador-dados:/app/data agregador-noticias
docker logs agregador
```

Depois de publicar, o banco começa vazio: cadastrar fontes (`POST /fontes`), chamar
`POST /atualizar` e `POST /classificar`, sempre com `Authorization: Bearer <APP_TOKEN>`.
A atualização não é automática.

## Pendências

- Publicar o app e conferir o acesso de fora da máquina local. A imagem Docker já foi
  construída e testada localmente.
- Trocar a chave do Gemini que esteve em `docs/` e apagar aquele arquivo.
- Sem limite de tentativas de senha; o bloqueio de rede não cobre troca de DNS entre
  a conferência e o download.
