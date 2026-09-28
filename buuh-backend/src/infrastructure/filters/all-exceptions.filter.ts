import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Filtro global de excepciones.
 *
 * Nest ya maneja bien las HttpException (NotFoundException, BadRequestException,
 * etc.) y por defecto no filtra el stack de errores inesperados al cliente, pero
 * el formato de la respuesta variaba según qué lanzara cada capa. Este filtro
 * centraliza esa respuesta con una forma consistente (`statusCode`, `message`,
 * `error`, `path`, `timestamp`) para TODO lo que sale del API, y loguea
 * server-side cualquier error 5xx o no controlado con su stack completo para
 * poder diagnosticarlo, sin exponer nunca ese detalle en la respuesta HTTP.
 *
 * Los errores 4xx conservan los campos extra que el código lanzó a propósito
 * (p. ej. `code` y `orderId` del 409 OPEN_ORDER_EXISTS, spec 014), para que el
 * frontend pueda actuar. En los 5xx nunca se agrega nada.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionsFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttpException = exception instanceof HttpException;
    const known = isHttpException ? null : knownClientError(exception);
    const status = isHttpException
      ? exception.getStatus()
      : known?.status ?? HttpStatus.INTERNAL_SERVER_ERROR;

    const httpBody = isHttpException ? exception.getResponse() : null;
    const isHttpBodyObject = httpBody !== null && typeof httpBody === 'object';

    const message = isHttpException
      ? isHttpBodyObject
        ? ((httpBody as Record<string, unknown>).message ?? exception.message)
        : httpBody
      : known?.message ?? 'Ocurrió un error inesperado. Intenta de nuevo en unos minutos.';

    const error = isHttpBodyObject
      ? (httpBody as Record<string, unknown>).error
      : undefined;

    // Cualquier error inesperado (no HttpException) o un 5xx real se loguea
    // completo para diagnóstico; nunca se manda ese detalle al cliente.
    if ((!isHttpException && !known) || status >= 500) {
      const err = exception as Error;
      this.logger.error(
        `${request.method} ${request.originalUrl} -> ${status}: ${err?.message ?? exception}`,
        err?.stack,
      );
    }

    const extra: Record<string, unknown> = {};
    if (isHttpBodyObject && status < 500) {
      for (const [key, value] of Object.entries(httpBody as Record<string, unknown>)) {
        if (!['statusCode', 'message', 'error'].includes(key)) extra[key] = value;
      }
    }

    response.status(status).json({
      ...extra,
      statusCode: status,
      error,
      message,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Errores que no son HttpException pero sí son culpa del cliente (spec 016,
 * H10). Antes respondían 500. Nunca se devuelve el mensaje original (podría
 * revelar nombres de tablas o restricciones).
 */
function knownClientError(exception: unknown): { status: number; message: string } | null {
  const e = exception as { status?: unknown; statusCode?: unknown; type?: unknown; code?: unknown; name?: unknown } | null;
  if (!e || typeof e !== 'object') return null;

  // body-parser (Express): body demasiado grande o JSON inválido.
  const status = typeof e.status === 'number' ? e.status : typeof e.statusCode === 'number' ? e.statusCode : null;
  if (e.type === 'entity.too.large' || status === 413) {
    return { status: HttpStatus.PAYLOAD_TOO_LARGE, message: 'La petición es demasiado grande' };
  }
  if (e.type === 'entity.parse.failed') {
    return { status: HttpStatus.BAD_REQUEST, message: 'El cuerpo de la petición no es JSON válido' };
  }

  // Postgres 22P02: texto con formato inválido para el tipo (uuid, enum, número).
  if (e.name === 'QueryFailedError' && e.code === '22P02') {
    return { status: HttpStatus.BAD_REQUEST, message: 'Algún dato tiene un formato inválido' };
  }
  return null;
}
