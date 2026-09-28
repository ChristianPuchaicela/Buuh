import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import * as zlib from 'zlib';
import { ImageProcessorService, MAX_OUTPUT_SIDE_PX } from './image-processor.service';

// Tests con sharp real (sin mocks): generan imágenes en memoria.
describe('ImageProcessorService', () => {
  const processor = new ImageProcessorService();

  const jpeg = (width: number, height: number, withMeta?: sharp.WriteableMetadata) => {
    let img = sharp({ create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } } }).jpeg();
    if (withMeta) img = img.withMetadata(withMeta);
    return img.toBuffer();
  };

  it('converts a large phone JPEG to a WebP no bigger than 1600 px', async () => {
    const input = await jpeg(4000, 3000);
    const out = await processor.process(input);

    expect(out.mime).toBe('image/webp');
    expect(Math.max(out.width, out.height)).toBe(MAX_OUTPUT_SIDE_PX);
    expect(out.width / out.height).toBeCloseTo(4000 / 3000, 1);
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe('webp');
    expect(out.sizeBytes).toBe(out.data.length);
    expect(out.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('never enlarges a small image', async () => {
    const out = await processor.process(await jpeg(300, 200));
    expect([out.width, out.height]).toEqual([300, 200]);
  });

  it('strips EXIF metadata, including GPS location', async () => {
    const input = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#888' } })
      .jpeg()
      .withExif({
        IFD0: { Make: 'TelefonoDePrueba', Copyright: 'dato privado' },
        IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '0/1 13/1 0/1' },
      })
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined(); // la entrada sí lo tiene

    const out = await processor.process(input);
    const meta = await sharp(out.data).metadata();
    expect(meta.exif).toBeUndefined();
    expect(out.data.includes(Buffer.from('TelefonoDePrueba'))).toBe(false);
  });

  it('applies the EXIF orientation so portrait phone photos are not sideways', async () => {
    // 400×200 con orientación 6 (girar 90°) → debe salir 200×400.
    const input = await jpeg(400, 200, { orientation: 6 });
    const out = await processor.process(input);
    expect([out.width, out.height]).toEqual([200, 400]);
  });

  it('accepts PNG and WebP too', async () => {
    const png = await sharp({ create: { width: 50, height: 50, channels: 4, background: '#00000000' } }).png().toBuffer();
    const webp = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#fff' } }).webp().toBuffer();
    await expect(processor.process(png)).resolves.toMatchObject({ mime: 'image/webp' });
    await expect(processor.process(webp)).resolves.toMatchObject({ mime: 'image/webp' });
  });

  it('rejects a file that only pretends to be an image', async () => {
    await expect(processor.process(Buffer.from('soy texto con extension .jpg'))).rejects.toThrow(BadRequestException);
  });

  it('rejects SVG (may contain scripts) and GIF', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).gif().toBuffer();
    await expect(processor.process(svg)).rejects.toThrow(BadRequestException);
    await expect(processor.process(gif)).rejects.toThrow(BadRequestException);
  });

  it('rejects a truncated (corrupt) JPEG', async () => {
    const full = await jpeg(600, 400);
    await expect(processor.process(full.subarray(0, 200))).rejects.toThrow(/dañada/);
  });

  it('rejects decompression bombs above 50 megapixels', async () => {
    // PNG de pocos bytes cuya cabecera declara 8000×8000 (64 MP): sharp lo
    // rechaza al leer la cabecera, antes de reservar memoria para los píxeles.
    const chunk = (type: string, data: Buffer) => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length);
      const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
      const crc = Buffer.alloc(4);
      crc.writeUInt32BE(zlib.crc32(body));
      return Buffer.concat([len, body, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(8000, 0); // ancho
    ihdr.writeUInt32BE(8000, 4); // alto
    ihdr.writeUInt8(8, 8); // 8 bits
    ihdr.writeUInt8(0, 9); // escala de grises
    const bomb = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', zlib.deflateSync(Buffer.alloc(16))),
      chunk('IEND', Buffer.alloc(0)),
    ]);
    await expect(processor.process(bomb)).rejects.toThrow(/megapíxeles/);
  });
});
