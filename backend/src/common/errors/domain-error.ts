/**
 * Erro de domínio: nunca vaza stack trace para o cliente.
 * `status` é o HTTP status; `code` é estável para o app.
 */
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'DomainError';
  }

  static notFound(code: string, message: string): DomainError {
    return new DomainError(code, message, 404);
  }

  static forbidden(code: string, message: string): DomainError {
    return new DomainError(code, message, 403);
  }

  static unauthorized(code: string, message: string): DomainError {
    return new DomainError(code, message, 401);
  }

  static conflict(code: string, message: string, details?: unknown): DomainError {
    return new DomainError(code, message, 409, details);
  }

  static unprocessable(code: string, message: string, details?: unknown): DomainError {
    return new DomainError(code, message, 422, details);
  }
}
