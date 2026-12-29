// Todo texto vindo dos feeds é inserido com textContent, nunca como HTML.
const $ = (id) => document.getElementById(id);

function hoje() {
  const agora = new Date();
  return new Date(agora - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

async function api(caminho, method = 'GET') {
  const senha = $('senha').value;
  const res = await fetch(caminho, {
    method,
    headers: senha ? { Authorization: `Bearer ${encodeURIComponent(senha)}` } : {},
  });
  const corpo = await res.json();
  if (!res.ok) throw new Error(corpo.erro);
  return corpo;
}

// Executa uma ação da tela e mostra o erro, se houver.
async function tentar(acao, botao) {
  $('aviso').textContent = '';
  if (botao) botao.disabled = true;
  try {
    await acao();
  } catch (erro) {
    $('aviso').textContent = erro.message;
  } finally {
    if (botao) botao.disabled = false;
  }
}

function elemento(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

// Só links http e https são clicáveis.
function titulo(artigo) {
  if (!/^https?:\/\//i.test(artigo.link)) return elemento('strong', artigo.titulo);
  const a = elemento('a', artigo.titulo);
  a.href = artigo.link;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function botao(texto, acao) {
  const el = elemento('button', texto);
  el.addEventListener('click', () => tentar(acao, el));
  return el;
}

function item(artigo) {
  const li = elemento('li');
  const detalhes = [artigo.fonte, artigo.tema, artigo.data_publicacao].filter(Boolean).join(' · ');
  const resumo = elemento('p', '', 'resumo');
  li.append(titulo(artigo), elemento('small', detalhes));

  li.append(
    botao('Resumo', async () => {
      resumo.textContent = 'Gerando resumo...';
      try {
        resumo.textContent = (await api(`/artigos/${artigo.id}/resumo`)).resumo;
      } catch (erro) {
        resumo.textContent = '';
        throw erro;
      }
    }),
    botao(artigo.favorito ? 'Desfavoritar' : 'Favoritar', async () => {
      await api(`/artigos/${artigo.id}/favoritar`, artigo.favorito ? 'DELETE' : 'POST');
      await carregar();
    }),
    resumo,
  );
  return li;
}

function preencher(lista, itens, vazio) {
  $(lista).replaceChildren(...(itens.length ? itens : [elemento('li', vazio)]));
}

// Mesma ordem de src/services/temas.js, mais os artigos ainda não classificados.
const TEMAS = [
  'tecnologia', 'economia', 'esportes', 'politica', 'ciencia', 'saude', 'cultura', 'sociedade',
  'mundo', 'outros', 'sem tema',
];
let grafico;

// Contado no navegador a partir da lista já carregada, sem nova chamada ao servidor.
function desenharGrafico(noticias) {
  const totais = TEMAS.map((tema) => noticias.filter((n) => (n.tema ?? 'sem tema') === tema).length);

  $('tabela').replaceChildren(
    ...TEMAS.map((tema, i) => {
      const linha = elemento('tr');
      linha.append(elemento('td', tema), elemento('td', String(totais[i])));
      return linha;
    }),
  );

  // Sem acesso ao CDN o gráfico some, mas a tabela e o resto da página continuam.
  if (!window.Chart) {
    $('grafico').parentElement.hidden = true;
    return;
  }
  if (grafico) {
    grafico.data.datasets[0].data = totais;
    grafico.update();
    return;
  }
  grafico = new Chart($('grafico'), {
    type: 'bar',
    data: {
      labels: TEMAS,
      datasets: [
        { label: 'Notícias', data: totais, backgroundColor: '#2a78d6', borderRadius: 4, maxBarThickness: 18 },
      ],
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eee' } },
        y: { grid: { display: false } },
      },
    },
  });
}

// Abrir a página não chama a IA.
async function carregar() {
  const data = encodeURIComponent($('data').value);
  const [noticias, favoritos] = await Promise.all([
    api(`/artigos?data_inicio=${data}&data_fim=${data}`),
    api('/favoritos'),
  ]);
  desenharGrafico(noticias);
  preencher('noticias', noticias.map(item), 'Nenhuma notícia nesta data.');
  preencher('favoritos', favoritos.map(item), 'Nenhum favorito ainda.');
}

async function gerarDigest() {
  $('aviso').textContent = 'Gerando o digest, pode levar até um minuto...';
  const { artigos } = await api(`/digest?data=${encodeURIComponent($('data').value)}`);
  $('aviso').textContent = '';
  const itens = artigos.map((artigo) => {
    const li = elemento('li');
    li.append(
      titulo(artigo),
      elemento('small', [artigo.fonte, artigo.tema].filter(Boolean).join(' · ')),
      elemento('p', artigo.resumo ?? 'Resumo ainda não gerado.', 'resumo'),
    );
    return li;
  });
  preencher('noticias', itens, 'Nenhuma notícia nesta data.');
}

$('data').value = hoje();
$('senha').value = sessionStorage.getItem('senha') ?? '';
$('senha').addEventListener('change', () => sessionStorage.setItem('senha', $('senha').value));
$('data').addEventListener('change', () => tentar(carregar));
$('digest').addEventListener('click', () => tentar(gerarDigest, $('digest')));
tentar(carregar);
