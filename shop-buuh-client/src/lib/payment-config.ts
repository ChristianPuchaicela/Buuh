/**
 * Datos de cobro de Buuh: ÚNICA fuente en el frontend (spec 009, Fase 0).
 *
 * Antes estaban duplicados en tres páginas y con cédulas distintas (spec 008).
 * Cuando exista el endpoint de configuración de pagos en el backend (spec 008)
 * o la integración comercial de Deuna (spec 009), este módulo se reemplaza.
 */

export const BANK_TRANSFER = {
  bank: 'Pichincha',
  accountType: 'Ahorros',
  accountNumber: '2211983076',
  holder: 'Christian Geovanny Puchaicela Curipoma',
  holderId: '1725447294',
} as const;

/**
 * Deuna interino (spec 009, Fase 0): QR estático y link de cobro personales.
 * No llevan monto ni número de orden y no confirman el pago a Buuh: el cliente
 * ingresa el monto a mano y el pago se verifica con comprobante, como la
 * transferencia.
 */
export const DEUNA_STATIC = {
  holderName: 'Christian Geovanny',
  // Extraído del PDF "qrDeuna.pdf" entregado por Christian. El QR no vence.
  qrImageSrc: '/pagos/deuna-qr.png',
  // Link de cobro de la app Deuna. VENCE: para renovarlo, generar uno nuevo en
  // la app y actualizar payLink + payLinkExpiresAt.
  payLink:
    'https://pagar.deuna.app/H92p/U2FsdGVkX1/D+T9MyvSfHwHyTfjJXk94ClmUlvhuq+bwxC3hXMEVJa+i2ym1QX/kOcaYO3jN58M3v/LQIcZD01hgg1ZZFPThLi9jpwYUleSf2u1DTR2qBd6UK4cNS4+tbQSS+xlLDuvE3+7GaLdv9KlJlWJVQst1CF3XgWJWX6HHTe41G8jefyFVL54vKRWFeps2LDLDbouspSh2kPYEkA==',
  // Fin del 27 de octubre de 2026, hora de Ecuador (UTC-5).
  payLinkExpiresAt: '2026-10-27T23:59:59-05:00',
} as const;

/** true mientras el link de cobro de Deuna siga vigente. */
export function isDeunaLinkActive(now: Date = new Date()): boolean {
  return now < new Date(DEUNA_STATIC.payLinkExpiresAt);
}

/** WhatsApp de Buuh: comprobantes, cambios de pedido y reembolsos. */
export const WHATSAPP_NUMBER = '593993447232';

export function whatsappUrl(text?: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
