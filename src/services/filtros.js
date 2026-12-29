import { ValidationError } from '../errors.js';
import { TEMAS } from './temas.js';

const PERMITIDOS = ['tema', 'fonte', 'data_inicio', 'data_fim'];

function dataValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(valor);
}

function lerParametros(query, permitidos) {
  const filtros = {};
  for (const [nome, valor] of Object.entries(query)) {
    if (!permitidos.includes(nome)) {
      throw new ValidationError(`Parâmetro desconhecido: "${nome}"`);
    }
    if (typeof valor !== 'string' || !valor.trim()) {
      throw new ValidationError(`Informe um único valor para "${nome}"`);
    }
    filtros[nome] = valor.trim();
  }

  if (filtros.tema && !TEMAS.includes(filtros.tema)) {
    throw new ValidationError(`Tema inválido. Use um destes: ${TEMAS.join(', ')}`);
  }
  for (const nome of ['data', 'data_inicio', 'data_fim']) {
    if (filtros[nome] && !dataValida(filtros[nome])) {
      throw new ValidationError(`"${nome}" deve ser uma data válida no formato YYYY-MM-DD`);
    }
  }
  return filtros;
}

// Valida os parâmetros de GET /artigos e devolve só os filtros informados.
export function lerFiltros(query) {
  const filtros = lerParametros(query, PERMITIDOS);
  const { data_inicio, data_fim } = filtros;
  if (data_inicio && data_fim && data_inicio > data_fim) {
    throw new ValidationError('"data_inicio" não pode ser posterior a "data_fim"');
  }
  return filtros;
}

// Valida os parâmetros de GET /digest: data obrigatória e tema opcional.
export function lerFiltrosDigest(query) {
  const filtros = lerParametros(query, ['data', 'tema']);
  if (!filtros.data) throw new ValidationError('O parâmetro "data" é obrigatório');
  return filtros;
}
