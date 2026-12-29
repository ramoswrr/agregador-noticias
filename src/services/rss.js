import Parser from 'rss-parser';
import { ValidationError } from '../errors.js';
import { exigirEnderecoPublico } from './rede.js';

const parser = new Parser();

const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');

export function validarUrl(url) {
  if (!texto(url)) throw new ValidationError('O campo "url" é obrigatório');

  const endereco = url.trim();
  const parsed = URL.canParse(endereco) ? new URL(endereco) : null;
  if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) {
    throw new ValidationError('URL inválida: use um endereço http ou https');
  }
  return parsed;
}

function paraArtigo(item, fonte) {
  return {
    titulo: texto(item.title),
    link: texto(item.link),
    data_publicacao: item.isoDate?.slice(0, 10) ?? null,
    fonte,
    // Feeds Atom só com <summary> trazem HTML; contentSnippet já vem sem tags.
    conteudo: texto(item.contentSnippet) || texto(item.summary).replace(/<[^>]*>/g, ''),
  };
}

// Usa a codificação do cabeçalho HTTP ou da declaração XML; o padrão é UTF-8.
function decodificar(bytes, contentType) {
  const inicio = new TextDecoder('latin1').decode(bytes.slice(0, 200));
  const charset =
    contentType?.match(/charset=["']?([\w-]+)/i)?.[1] ??
    inicio.match(/encoding=["']([\w-]+)["']/i)?.[1];

  try {
    return new TextDecoder(charset ?? 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes); // codificação desconhecida
  }
}

// O download é feito com fetch, que descompacta gzip (o rss-parser não faz isso).
// Os redirecionamentos são seguidos à mão para conferir cada destino.
async function baixar(endereco) {
  const signal = AbortSignal.timeout(10_000);
  let url = endereco;
  let res;

  for (let saltos = 0; ; saltos++) {
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('protocolo não aceito');
    await exigirEnderecoPublico(url);
    res = await fetch(url, {
      headers: { 'User-Agent': 'agregador-noticias/0.1' },
      redirect: 'manual',
      signal,
    });

    const destino = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !destino) break;
    if (saltos === 5) throw new Error('redirecionamentos demais');
    url = new URL(destino, url);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return decodificar(await res.arrayBuffer(), res.headers.get('content-type'));
}

// Lê o feed e retorna o endereço normalizado, o nome e os artigos.
export async function buscarFeed(url) {
  const endereco = validarUrl(url);

  let feed;
  try {
    feed = await parser.parseString(await baixar(endereco));
  } catch (erro) {
    // Em conexão recusada a mensagem da causa vem vazia; o código identifica o erro.
    const motivo = erro.cause?.message || erro.cause?.code || erro.message;
    console.warn(`Falha ao ler o feed ${endereco.origin}${endereco.pathname}: ${motivo}`);
    throw new ValidationError('Não foi possível ler um feed RSS válido nesse endereço');
  }

  const fonte = texto(feed.title) || endereco.hostname;

  // Invertido para que, na mesma data, a ordem do feed seja preservada na listagem.
  const artigos = feed.items
    .map((item) => paraArtigo(item, fonte))
    .filter((artigo) => artigo.link)
    .reverse();

  return { url: endereco.href, nome: fonte, artigos };
}
