export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export class ValidationError extends HttpError {
  constructor(message) {
    super(422, message);
  }
}

export class AiError extends HttpError {
  constructor(message = 'Não foi possível gerar o resumo agora. Tente novamente.') {
    super(502, message);
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Recurso não encontrado') {
    super(404, message);
  }
}
