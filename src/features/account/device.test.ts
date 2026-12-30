import { describe, expect, test } from 'vitest';
import { device } from './device';

describe('device', () => {
  test('names the browser and the system', () => {
    const chrome =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0 Safari/537.36';
    expect(device(chrome)).toBe('Chrome · Windows');
    expect(device(`${chrome} Edg/161.0`)).toBe('Edge · Windows');
    expect(
      device('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Safari/604.1')
    ).toBe('Safari · iPhone');
  });

  test('gives nothing for what it does not know', () => {
    expect(device('curl/8.0')).toBeNull();
  });
});
