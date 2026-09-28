import { ConflictException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function run(exception: unknown) {
  const json = jest.fn();
  const response = { status: jest.fn().mockReturnValue({ json }) };
  const host: any = {
    switchToHttp: () => ({ getResponse: () => response, getRequest: () => ({ method: 'POST', originalUrl: '/pedidos' }) }),
  };
  new AllExceptionsFilter().catch(exception, host);
  return { status: response.status.mock.calls[0][0], body: json.mock.calls[0][0] };
}

describe('AllExceptionsFilter', () => {
  it('keeps the extra fields of a 4xx (e.g. 409 OPEN_ORDER_EXISTS with the order id)', () => {
    const { status, body } = run(
      new ConflictException({ statusCode: 409, code: 'OPEN_ORDER_EXISTS', message: 'Ya tienes un pedido pendiente', orderId: 'o1' }),
    );
    expect(status).toBe(409);
    expect(body).toMatchObject({ statusCode: 409, code: 'OPEN_ORDER_EXISTS', orderId: 'o1', message: 'Ya tienes un pedido pendiente', path: '/pedidos' });
  });

  it('keeps the plain shape for a simple 4xx', () => {
    const { body } = run(new NotFoundException('Orden no encontrada'));
    expect(body).toMatchObject({ statusCode: 404, message: 'Orden no encontrada', error: 'Not Found' });
  });

  it('never exposes extra fields or details of a 5xx or an unexpected error', () => {
    const http5xx = run(new InternalServerErrorException({ message: 'x', secret: 'dsn' }));
    expect(http5xx.body).not.toHaveProperty('secret');

    const unexpected = run(new Error('password=hunter2'));
    expect(unexpected.status).toBe(500);
    expect(JSON.stringify(unexpected.body)).not.toContain('hunter2');
  });

  it('body too large → 413 and invalid JSON → 400 (spec 016)', () => {
    const tooLarge = Object.assign(new Error('request entity too large'), { status: 413, type: 'entity.too.large' });
    expect(run(tooLarge)).toMatchObject({ status: 413, body: { message: 'La petición es demasiado grande' } });
    const badJson = Object.assign(new SyntaxError('Unexpected token'), { status: 400, type: 'entity.parse.failed' });
    expect(run(badJson).status).toBe(400);
  });

  it('Postgres invalid format (22P02) → 400 without leaking the database message', () => {
    const pg = Object.assign(new Error('invalid input syntax for type uuid: "abc"'), { name: 'QueryFailedError', code: '22P02' });
    const { status, body } = run(pg);
    expect(status).toBe(400);
    expect(JSON.stringify(body)).not.toContain('uuid');
  });

  it('other database errors stay a generic 500', () => {
    const fk = Object.assign(new Error('violates foreign key constraint "FK_x" on table "order_items"'), { name: 'QueryFailedError', code: '23503' });
    const { status, body } = run(fk);
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain('FK_x');
  });
});
