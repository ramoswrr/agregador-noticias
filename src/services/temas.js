// Classificação por palavras-chave. A ordem dos temas é o critério de desempate.
// Escreva as palavras em minúsculas e sem acentos.
const PALAVRAS = {
  tecnologia: [
    'tecnologia', 'inteligencia artificial', 'ia', 'software', 'aplicativo', 'app', 'internet',
    'celular', 'smartphone', 'computador', 'robo', 'chip', 'google', 'apple', 'microsoft', 'meta',
    'openai', 'whatsapp', 'instagram', 'tiktok', 'redes sociais', 'ciberataque', 'hacker',
    'digital', 'startup',
  ],
  economia: [
    'economia', 'economico', 'inflacao', 'juros', 'pib', 'dolar', 'bolsa de valores', 'mercado', 'banco',
    'imposto', 'impostos', 'salario', 'emprego', 'desemprego', 'empresa', 'empresas', 'precos',
    'investimento', 'tarifa', 'tarifas', 'exportacoes', 'petroleo', 'orcamento', 'divida',
    'dividas', 'agronegocio', 'recuperacao judicial',
  ],
  esportes: [
    'esporte', 'esportes', 'futebol', 'gol', 'copa', 'campeonato', 'selecao', 'jogador',
    'tecnico', 'atleta', 'olimpiadas', 'libertadores', 'brasileirao', 'flamengo', 'corinthians',
    'palmeiras', 'formula 1', 'tenis', 'basquete', 'volei', 'medalha',
  ],
  politica: [
    'politica', 'politico', 'governo', 'presidente', 'congresso', 'senado', 'camara',
    'deputado', 'senador', 'ministro', 'stf', 'eleicao', 'eleicoes', 'partido', 'lula',
    'bolsonaro', 'prefeito', 'governador', 'projeto de lei',
  ],
  ciencia: [
    'ciencia', 'cientista', 'cientistas', 'cientifico', 'pesquisadores', 'especie', 'especies',
    'evolucao', 'natureza', 'animais', 'fossil', 'matematica', 'fisica', 'astronomia', 'planeta',
    'espaco', 'nasa', 'universo', 'clima', 'aquecimento global',
  ],
  saude: [
    'saude', 'doenca', 'doencas', 'medico', 'medicos', 'hospital', 'vacina', 'virus', 'cancer',
    'tratamento', 'sintomas', 'alimentacao', 'dieta', 'ressaca', 'saude mental', 'sus', 'anvisa',
  ],
  cultura: [
    'cultura', 'filme', 'filmes', 'cinema', 'serie', 'series', 'tv', 'musica', 'cantor',
    'cantora', 'show', 'livro', 'livros', 'escritor', 'arte', 'artista', 'teatro', 'museu',
    'festival', 'oscar', 'novela',
  ],
  sociedade: [
    'sociedade', 'familia', 'natal', 'igualdade de genero', 'mulheres', 'licenca paternidade',
    'direitos humanos', 'educacao', 'escola', 'igreja', 'religiao', 'cnbb', 'padres', 'bispo',
    'idosos', 'incendio', 'tragedia', 'violencia', 'policia', 'crime',
  ],
  mundo: [
    'mundo', 'eua', 'estados unidos', 'trump', 'china', 'russia', 'ucrania', 'europa', 'israel',
    'gaza', 'ira', 'argentina', 'venezuela', 'cuba', 'onu', 'guerra', 'internacional',
    'papa', 'otan', 'cubanos', 'iranianos', 'cisjordania',
  ],
};

export const TEMAS = [...Object.keys(PALAVRAS), 'outros'];

// Devolve o texto em palavras sem acentos, com espaços nas pontas para casar palavra inteira.
function normalizar(texto) {
  const semAcentos = texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return ` ${semAcentos.split(/[^a-z0-9]+/).filter(Boolean).join(' ')} `;
}

export function classificar({ titulo, conteudo }) {
  const noTitulo = normalizar(titulo);
  const noConteudo = normalizar(conteudo);
  let melhor = 'outros';
  let maior = 0;

  for (const [tema, palavras] of Object.entries(PALAVRAS)) {
    let pontos = 0;
    for (const palavra of palavras) {
      if (noTitulo.includes(` ${palavra} `)) pontos += 2;
      if (noConteudo.includes(` ${palavra} `)) pontos += 1;
    }
    if (pontos > maior) {
      melhor = tema;
      maior = pontos;
    }
  }
  return melhor;
}
