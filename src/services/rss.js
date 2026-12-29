import Parser from 'rss-parser';
import { ValidationError } from '../errors.js';

const parser = new Parser({ timeout: 10_000 });

const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');

function validarUrl(url) {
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

export async function buscarArtigos(url) {
  const endereco = validarUrl(url);

  let feed;
  try {
    feed = await parser.parseURL(endereco.href);
  } catch {
    throw new ValidationError('Não foi possível ler um feed RSS válido nesse endereço');
  }

  const fonte = texto(feed.title) || endereco.hostname;

  // Invertido para que, na mesma data, a ordem do feed seja preservada na listagem.
  return feed.items
    .map((item) => paraArtigo(item, fonte))
    .filter((artigo) => artigo.link)
    .reverse();
}
