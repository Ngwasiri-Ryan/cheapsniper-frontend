import { describe, expect, it } from 'vitest';
import { splitter } from './mjpeg';

const part = (body: string) =>
  `--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${body.length}\r\n\r\n${body}\r\n`;

describe('splitter', () => {
  it('finds each picture however the bytes are cut', () => {
    const bytes = new TextEncoder().encode(part('one') + part('second'));
    for (const size of [1, 2, 7, bytes.length]) {
      const found: string[] = [];
      const take = splitter((jpeg) => found.push(new TextDecoder().decode(jpeg)));
      for (let at = 0; at < bytes.length; at += size) take(bytes.subarray(at, at + size));
      expect(found).toEqual(['one', 'second']);
    }
  });

  it('refuses an answer that is not a picture stream', () => {
    const take = splitter(() => {});
    expect(() => take(new TextEncoder().encode('<html>\r\n\r\n'))).toThrow();
  });
});
