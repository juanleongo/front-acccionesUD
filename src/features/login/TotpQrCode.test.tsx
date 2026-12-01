// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildQrMatrix } from './TotpQrCode';

describe('TotpQrCode matrix ISO 18004 compliance', () => {
  it('writes identical format bits (EC L, Mask 0 -> 0x77c4) on both finder copies', () => {
    const matrix = buildQrMatrix(
      'otpauth://totp/Acciones%20UD:mateo.benavides@gmail.com?secret=OESWUUCT4WQWLEG4MRS455JGECPCCR4E&issuer=Acciones%20UD',
    );
    const size = matrix.length;
    expect(size).toBe(41); // Version 6

    const copy1: number[] = [];
    for (let i = 0; i <= 5; i++) copy1.push(Number(matrix[8]![i]));
    copy1.push(Number(matrix[8]![7]));
    copy1.push(Number(matrix[8]![8]));
    copy1.push(Number(matrix[7]![8]));
    for (let i = 5; i >= 0; i--) copy1.push(Number(matrix[i]![8]));

    const copy2: number[] = [];
    for (let i = size - 1; i >= size - 7; i--)
      copy2.push(Number(matrix[i]![8]));
    for (let i = size - 8; i < size; i++) copy2.push(Number(matrix[8]![i]));

    const expected = '111011111000100';
    expect(copy1.join('')).toBe(expected);
    expect(copy2.join('')).toBe(expected);
  });

  it('writes symmetric 18-bit version info blocks for long Gmail otpauth URIs (Version 7+)', () => {
    const matrix = buildQrMatrix(
      'otpauth://totp/Acciones%20UD:valentina.gomez.restrepo.accionesud@gmail.com?secret=OESWUUCT4WQWLEG4MRS455JGECPCCR4E&issuer=Acciones%20UD',
    );
    const size = matrix.length;
    expect(size).toBe(45); // Version 7

    const expectedV7 = 0x07c94;
    for (let k = 0; k < 18; k++) {
      const bit = ((expectedV7 >> k) & 1) === 1;
      const major = Math.floor(k / 3);
      const minor = size - 11 + (k % 3);
      expect(matrix[major]![minor]).toBe(bit);
      expect(matrix[minor]![major]).toBe(bit);
    }
  });
});
