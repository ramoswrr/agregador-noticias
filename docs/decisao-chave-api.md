# Decisão: como proteger a chave da API do Gemini

**Data:** 2026-12-28
**Contexto:** a chave não pode ficar exposta a outras pessoas ou IAs, principalmente
com o app em produção. O Claude me apresentou as opções abaixo e perguntou antes
de implementar. **Eu escolhi a opção A** e pedi a regra de bloqueio.

## Opções para a máquina de desenvolvimento

### A. Arquivo `.env` — ESCOLHIDA
A chave fica em um arquivo `.env` na raiz do projeto, carregado pelo servidor ao
iniciar e ignorado pelo Git.
- A favor: simples e comum em projetos Node.
- Contra: fica em texto puro na pasta do projeto; um programa ou IA com acesso aos
  arquivos pode ler.

### B. Variável de ambiente do Windows (era a recomendada pelo Claude)
A chave fica na conta do Windows, sem arquivo no projeto.
- A favor: nada sensível na pasta do projeto.
- Contra: um programa ou IA que execute comandos com o mesmo usuário ainda lê.

### C. Cofre criptografado do Windows
A chave fica criptografada e é carregada só ao iniciar o servidor.
- A favor: mais protegida em repouso.
- Contra: dá mais trabalho para configurar e usar.

## Em produção (recomendado em qualquer opção)
Usar o cofre de segredos da hospedagem (ou o Google Secret Manager), com uma chave
**diferente** da de desenvolvimento, que nunca passe pela máquina de trabalho nem
por conversas com IA. Não enviar o arquivo `.env` para o servidor.

## Proteções extras
- **Regra de bloqueio — CRIADA** em `.claude/settings.json`: impede o Claude de abrir
  ou editar os arquivos `.env` e `docs/API_Key_Gemini.txt`. Não é uma barreira
  absoluta: um script que abra o arquivo por conta própria não é bloqueado.
- **A fazer:** restringir a chave à API do Gemini no Google AI Studio.
- **A fazer:** antes de produção, gerar uma chave nova e desativar a atual, que
  esteve em texto puro em `docs/`.
- **A fazer:** apagar `docs/API_Key_Gemini.txt` depois de copiar o que for preciso.
