export class NotFoundError extends Error {
  constructor(message = 'Recurso no encontrado') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ForbiddenError extends Error {
  constructor(
    message = 'No tienes permiso para esta acción',
    public code: 'FORBIDDEN' | 'OWN_OFFER' = 'FORBIDDEN'
  ) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends Error {
  constructor(
    message = 'La operación entra en conflicto con el estado actual',
    public code:
      | 'DUPLICATE_APPLICATION'
      | 'OFFER_WITHDRAWN'
      | 'EMAIL_TAKEN' = 'DUPLICATE_APPLICATION'
  ) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class ValidationError extends Error {
  constructor(public fieldErrors: Record<string, string>) {
    super('Revisa los campos marcados');
    this.name = 'ValidationError';
  }
}
