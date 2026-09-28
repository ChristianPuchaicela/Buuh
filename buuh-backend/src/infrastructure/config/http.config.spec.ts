import { isOriginAllowed, parseAllowedOrigins, parseTrustProxy } from './http.config';

describe('http.config (spec 016)', () => {
  describe('parseTrustProxy', () => {
    it('defaults to 1 hop in production and off in development', () => {
      expect(parseTrustProxy(undefined, 'production')).toBe(1);
      expect(parseTrustProxy('', 'development')).toBe(false);
    });

    it('accepts booleans, hop counts and IP lists', () => {
      expect(parseTrustProxy('true', 'production')).toBe(true);
      expect(parseTrustProxy('false', 'production')).toBe(false);
      expect(parseTrustProxy('2', 'production')).toBe(2);
      expect(parseTrustProxy('10.0.0.0/8, 127.0.0.1', 'production')).toBe('10.0.0.0/8, 127.0.0.1');
    });
  });

  describe('parseAllowedOrigins', () => {
    it('refuses to start in production without ALLOWED_ORIGINS', () => {
      expect(() => parseAllowedOrigins(undefined, 'production')).toThrow('ALLOWED_ORIGINS');
      expect(() => parseAllowedOrigins(' , ', 'production')).toThrow('ALLOWED_ORIGINS');
    });

    it('parses a comma separated list', () => {
      expect(parseAllowedOrigins('https://a.ec, https://b.ec', 'production')).toEqual(['https://a.ec', 'https://b.ec']);
      expect(parseAllowedOrigins(undefined, 'development')).toEqual([]);
    });
  });

  describe('isOriginAllowed', () => {
    it('allows listed origins and requests without Origin; rejects the rest', () => {
      expect(isOriginAllowed('https://a.ec', ['https://a.ec'])).toBe(true);
      expect(isOriginAllowed(undefined, ['https://a.ec'])).toBe(true);
      expect(isOriginAllowed('https://malicioso.example', ['https://a.ec'])).toBe(false);
    });

    it('allows everything only when no list is configured (development)', () => {
      expect(isOriginAllowed('https://cualquiera.example', [])).toBe(true);
    });
  });
});
