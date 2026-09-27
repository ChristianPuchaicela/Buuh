import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { DataSource } from 'typeorm';
import { AuditLog, AuditActionType } from '../database/entities/audit-log.entity';

// Campos que nunca deben persistirse en texto plano en el log de auditoría.
const SENSITIVE_FIELDS = ['password', 'password_hash', 'newPassword', 'confirmPassword', 'token'];

function redactSensitiveFields(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  const clone: Record<string, unknown> = { ...(body as Record<string, unknown>) };
  for (const field of SENSITIVE_FIELDS) {
    if (field in clone) clone[field] = '[REDACTED]';
  }
  return clone;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly dataSource: DataSource) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const method = req.method;

    // Solo auditamos cambios (POST, PATCH, DELETE, PUT)
    if (['GET', 'OPTIONS', 'HEAD'].includes(method)) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(async (responseBody) => {
        try {
          const user = req.user; // Viene del JWT Guard
          const ip = req.ip || req.connection.remoteAddress;
          const url = req.originalUrl;
          
          // Determinar tipo de acción (Lógica simple)
          let type = AuditActionType.HTTP_REQUEST;
          if (url.includes('/auth/login')) type = AuditActionType.LOGIN_FAILED; // (Manejado aparte usualmente, pero por si acaso)
          if (user?.role === 'ADMIN') type = AuditActionType.ADMIN_ACTION;
          if (url.includes('/ship') || url.includes('/verify')) type = AuditActionType.ORDER_STATUS_CHANGE;

          // Guardar Log (Fire and forget: no esperamos con await para no frenar la respuesta al cliente)
          this.saveLog({
            user_id: user?.id || 'ANONYMOUS',
            action_type: type,
            ip_address: ip,
            resource_affected: `${method} ${url}`,
            details: {
               // El webhook de pagos puede traer datos del pagador: ya queda
               // sanitizado en payment_events, aquí no se guarda (spec 009).
               body: url.includes('/deuna/webhook')
                 ? '[webhook omitido]'
                 : redactSensitiveFields(req.body), // Guardamos qué enviaron, sin datos sensibles
               // response: responseBody // Descomentar si quieres guardar qué respondió el server (Cuidado con datos sensibles)
            }
          });

        } catch (e) {
          this.logger.error('Error guardando log de auditoría', e);
        }
      }),
    );
  }

  private async saveLog(data: Partial<AuditLog>) {
    const repo = this.dataSource.getRepository(AuditLog);
    await repo.save(data);
  }
}