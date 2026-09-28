import { NotFoundException } from '@nestjs/common';
import { ImageController } from './image.controller';

describe('ImageController.serve', () => {
  const ID = '11111111-1111-4111-8111-111111111111';
  const content = { data: Buffer.from([1, 2, 3]), mime: 'image/webp', sha256: 'abc123' };
  let storage: { findContent: jest.Mock };
  let controller: ImageController;

  const res = () => {
    const r: any = { headers: {} as Record<string, unknown> };
    r.setHeader = jest.fn((k: string, v: unknown) => (r.headers[k] = v));
    r.status = jest.fn(() => r);
    r.end = jest.fn(() => r);
    return r;
  };

  beforeEach(() => {
    storage = { findContent: jest.fn().mockResolvedValue(content) };
    controller = new ImageController({} as any, storage as any);
  });

  it('serves the bytes with immutable cache, ETag, nosniff and cross-origin CORP', async () => {
    const r = res();
    await controller.serve(ID, { headers: {} }, r);

    expect(r.status).toHaveBeenCalledWith(200);
    expect(r.end).toHaveBeenCalledWith(content.data);
    expect(r.headers).toMatchObject({
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: '"abc123"',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
  });

  it('answers 304 without a body when the ETag matches', async () => {
    const r = res();
    await controller.serve(ID, { headers: { 'if-none-match': '"abc123"' } }, r);
    expect(r.status).toHaveBeenCalledWith(304);
    expect(r.end).toHaveBeenCalledWith();
  });

  it('returns 404 for an unknown id and for a malformed id (without querying)', async () => {
    storage.findContent.mockResolvedValueOnce(null);
    await expect(controller.serve(ID, { headers: {} }, res())).rejects.toThrow(NotFoundException);

    storage.findContent.mockClear();
    await expect(controller.serve("1' OR '1'='1", { headers: {} }, res())).rejects.toThrow(NotFoundException);
    expect(storage.findContent).not.toHaveBeenCalled();
  });
});
