# Agregador de Notícias com resumo por IA

Aplicação que importa notícias de feeds RSS, guarda os artigos em um banco local,
classifica por tema, gera resumos em português com o Gemini e mostra tudo em um
dashboard no navegador.

## O que faz

- Cadastra várias fontes RSS e busca as notícias novas de todas, sem duplicar.
- Classifica por tema usando palavras-chave (sem custo de IA).
- Filtra por tema, fonte e período.
- Resume artigos com IA, sob demanda, e guarda o resumo para não pagar duas vezes.
- Monta o digest de um dia.
- Marca favoritos.
- Mostra um dashboard com gráfico de notícias por tema.

**Tecnologias:** Node.js, Express 5, SQLite (`better-sqlite3`), `rss-parser`, SDK do
Gemini (`@google/genai`), Chart.js e Vitest.

## Instalar em outra máquina

### 1. Pré-requisitos

- [Node.js](https://nodejs.org) 20.12 ou mais recente (20.19+ para rodar os testes)
- [Git](https://git-scm.com) e, de preferência, o [GitHub CLI](https://cli.github.com)
- Uma chave da API do Gemini, criada no [Google AI Studio](https://aistudio.google.com)
  (só é necessária para os resumos e o digest)

### 2. Baixar o projeto

O repositório é privado, então é preciso entrar na conta que tem acesso:

```powershell
gh auth login
gh repo clone ramoswrr/agregador-noticias
cd agregador-noticias
```

### 3. Instalar as dependências

```powershell
npm ci
```

Avisos do npm sobre scripts bloqueados em `@google/genai` e `protobufjs` podem ser
ignorados.

### 4. Configurar

No Windows (PowerShell):

```powershell
Copy-Item .env.example .env
notepad .env
```

No Linux ou macOS:

```bash
cp .env.example .env
nano .env
```

| Variável | Para quê |
|---|---|
| `GEMINI_API_KEY` | chave do Gemini; sem ela só o resumo e o digest falham |
| `APP_TOKEN` | senha do app; pode ficar vazia no uso local |

Nunca envie o `.env` para o GitHub nem cole a chave em conversas. Ele já está no
`.gitignore`.

### 5. Rodar

```powershell
npm start        # ou: npm run dev, que reinicia ao alterar o código
```

Abra http://localhost:3000. Para parar, aperte `Ctrl+C`.

O banco `noticias.db` é criado na primeira execução e começa vazio. Para levar as
notícias de outra máquina, pare o app e copie esse arquivo.

## Como usar

### Primeira carga

Com o app rodando, em outro terminal PowerShell:

```powershell
# 1. cadastrar uma fonte
Invoke-RestMethod -Method Post http://localhost:3000/fontes -ContentType 'application/json' -Body '{"url":"https://feeds.bbci.co.uk/portuguese/rss.xml"}'

# 2. buscar as notícias
Invoke-RestMethod -Method Post http://localhost:3000/atualizar

# 3. classificar por tema
Invoke-RestMethod -Method Post http://localhost:3000/classificar
```

Outro feed para testar: `https://g1.globo.com/rss/g1/tecnologia/`.

A atualização não é automática: repita os passos 2 e 3 quando quiser notícias novas.

### Dashboard

- Escolha a **data** para ver as notícias do dia e o gráfico por tema.
- **Resumo** gera o resumo de um artigo.
- **Favoritar** guarda o artigo na lista de favoritos.
- **Gerar digest** resume as notícias do dia (até 20 resumos novos por vez).

Abrir a página não chama a IA.

### Senha

Se `APP_TOKEN` estiver definida, digite a senha no campo do dashboard. Nos comandos,
acrescente:

```powershell
-Headers @{ Authorization = "Bearer SUA-SENHA" }
```

Ela é exigida para alterar dados e para usar a IA. A leitura continua aberta.

## API

| Método e caminho | O que faz |
|---|---|
| `POST /fontes` `{ "url" }` | cadastra uma fonte |
| `GET /fontes` | lista as fontes |
| `DELETE /fontes/:id` | remove a fonte (os artigos ficam) |
| `POST /atualizar` | importa as novidades de todas as fontes |
| `POST /feeds/importar` `{ "url" }` | importa um feed sem cadastrá-lo |
| `POST /classificar` | classifica os artigos sem tema |
| `GET /artigos` | lista; aceita `tema`, `fonte`, `data_inicio`, `data_fim` |
| `GET /artigos/:id/resumo` | resumo por IA |
| `POST` / `DELETE /artigos/:id/favoritar` | marca ou desmarca favorito |
| `GET /favoritos` | lista os favoritos |
| `GET /digest?data=YYYY-MM-DD&tema=` | notícias do dia com resumos |
| `GET /` ou `/dashboard` | dashboard |

Temas: `tecnologia`, `economia`, `esportes`, `politica`, `ciencia`, `saude`,
`cultura`, `sociedade`, `mundo` e `outros`.

Datas seguem `YYYY-MM-DD` (horário UTC). Erros vêm como `{ "erro": "<mensagem>" }`:
422 para dados inválidos, 404 para o que não existe, 401 para senha errada e 502
quando a IA falha.

## Testes

```powershell
npm test
```

Não usam a sua chave, o seu banco nem a internet: a IA é simulada.

## Rodar com Docker

Crie um arquivo `.env.production` com `GEMINI_API_KEY` e `APP_TOKEN` (a senha é
obrigatória neste modo) e rode:

```powershell
docker build -t agregador-noticias .
docker run -d --name agregador --env-file .env.production -p 127.0.0.1:3000:3000 -v agregador-dados:/app/data agregador-noticias
```

Para publicar na internet, use uma hospedagem com HTTPS e disco persistente em
`/app/data`, cadastre as variáveis no cofre dela e use uma chave do Gemini diferente
da local. Os detalhes estão no [`CLAUDE.md`](CLAUDE.md).

## Problemas comuns

- **`{"erro":"Recurso não encontrado"}`:** o caminho não existe na API.
- **Tudo "sem tema":** rode `POST /classificar`.
- **Nenhuma notícia na data:** escolha outro dia no dashboard.
- **Resumo com erro 502:** confira a chave no `.env`, reinicie o app e veja o motivo
  no terminal. No nível gratuito há limite de uso.
- **Fonte recusada:** o endereço precisa ser um feed RSS público; `localhost` e
  redes internas são bloqueados.
- **Porta 3000 ocupada:** defina outra com `$env:PORT = "3001"`.

## Privacidade e limites

- No nível gratuito, o Google pode usar o texto enviado para melhorar seus
  produtos. Envie apenas notícias públicas.
- Há uma única senha, sem contas de usuário e sem limite de tentativas.

## Estrutura

```
src/        servidor, rotas, serviços e acesso ao banco
public/     dashboard
tests/      testes automatizados
specs/      especificações que guiaram o desenvolvimento
docs/       material de apoio
CLAUDE.md   convenções e decisões do projeto
```
