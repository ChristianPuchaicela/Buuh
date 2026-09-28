import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;
const MAX_KEYS = 10_000;

interface Entry {
  failures: number;
  resetAt: number;
}

/**
 * Límite de intentos fallidos de login por IP + correo (spec 016, H2).
 *
 * Reemplaza el bloqueo de la cuenta en la base: con aquel, un tercero podía
 * dejar a cualquier usuario (incluido el admin) sin poder entrar 30 minutos.
 * Aquí, 5 fallos desde una IP bloquean ESE correo desde ESA IP; el dueño
 * sigue pudiendo entrar desde la suya.
 *
 * Vive en memoria del proceso: con una instancia basta; con varias, cada una
 * cuenta por separado (se sumaría Redis si hiciera falta).
 */
@Injectable()
export class LoginAttemptLimiter {
  private readonly entries = new Map<string, Entry>();

  /** Reloj; los tests lo reemplazan. */
  now: () => number = () => Date.now();

  private key(ip: string, email: string) {
    return `${ip}|${email}`;
  }

  /** Lanza 429 si esa IP ya agotó los intentos para ese correo. */
  assertAllowed(ip: string, email: string): void {
    const entry = this.entries.get(this.key(ip, email));
    if (!entry) return;
    const remaining = entry.resetAt - this.now();
    if (remaining <= 0) {
      this.entries.delete(this.key(ip, email));
      return;
    }
    if (entry.failures >= MAX_FAILURES) {
      const minutes = Math.ceil(remaining / 60_000);
      throw new HttpException(
        `Demasiados intentos. Espera ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  registerFailure(ip: string, email: string): void {
    const key = this.key(ip, email);
    const now = this.now();
    const entry = this.entries.get(key);
    if (!entry || entry.resetAt <= now) {
      if (this.entries.size >= MAX_KEYS) this.prune(now);
      this.entries.set(key, { failures: 1, resetAt: now + WINDOW_MS });
    } else {
      entry.failures += 1;
    }
  }

  reset(ip: string, email: string): void {
    this.entries.delete(this.key(ip, email));
  }

  private prune(now: number) {
    for (const [key, entry] of this.entries) if (entry.resetAt <= now) this.entries.delete(key);
    // Si aun así está lleno (ataque masivo), se descarta lo más antiguo.
    while (this.entries.size >= MAX_KEYS) this.entries.delete(this.entries.keys().next().value!);
  }
}
