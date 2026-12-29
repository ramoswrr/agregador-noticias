import { ValidationError } from '../errors.js';
import { TEMAS } from './temas.js';

const PERMITIDOS = ['tema', 'fonte', 'data_inicio', 'data_fim'];

function dataValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(valor);
}

// Valida os parâmetros de GET /artigos e devolve só os filtros informados.
export function lerFiltros(query) {
  const filtros = {};
  for (const [nome, valor] of Object.entries(query)) {
    if (!PERMITIDOS.includes(nome)) {
      throw new ValidationError(`Parâmetro desconhecido: "${nome}"`);
    }
    if (typeof valor !== 'string' || !valor.trim()) {
      throw new ValidationError(`Informe um único valor para "${nome}"`);
    }
    filtros[nome] = valor.trim();
  }

  const { tema, data_inicio, data_fim } = filtros;
  if (tema && !TEMAS.includes(tema)) {
    throw new ValidationError(`Tema inválido. Use um destes: ${TEMAS.join(', ')}`);
  }
  for (const nome of ['data_inicio', 'data_fim']) {
    if (filtros[nome] && !dataValida(filtros[nome])) {
      throw new ValidationError(`"${nome}" deve ser uma data válida no formato YYYY-MM-DD`);
    }
  }
  if (data_inicio && data_fim && data_inicio > data_fim) {
    throw new ValidationError('"data_inicio" não pode ser posterior a "data_fim"');
  }
  return filtros;
}
