import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { deflateSync } from 'node:zlib';

import { afterEach, describe, expect, it } from 'vitest';

import {
  decodePng,
  formatVisualDiffSummary,
  summarizeVisualDiffs,
} from '@/scripts/visual-diff-summary';

const tempDirs: string[] = [];

// Independent fixture (verified with PIL) using PNG scanline filters 0–4.
const FILTERED_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAMAAAAFCAYAAACAcVaiAAAAM0lEQVR4nGPgNgitmn/kJZ9xRO0ixuNvBM2mQAHTHiTA/E9A2XQFGGisYAGJTAGLT5kCAB6wIwHD+wBHAAAAAElFTkSuQmCC';
const FILTERED_RGBA_BASE64 =
  'CzBVep/E6Q4zWH2ix+wRNluApcrvFDleg6jN8hc8YYar0PUaP2SJrtP4HUJnjLHW+yBFao+02f4jSG2S';

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'fastfood-visual-diff-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
  return Buffer.concat([length, typeBytes, data, crc]);
}

function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (stride + 1);
    raw[rowOffset] = 0;
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowOffset + 1);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', new Uint8Array()),
  ]);
}

function solidPixels(width: number, height: number, rgba: [number, number, number, number]) {
  const pixels = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    pixels.set(rgba, index * 4);
  }
  return pixels;
}

function setPixel(
  pixels: Uint8Array,
  width: number,
  x: number,
  y: number,
  rgba: [number, number, number, number]
) {
  pixels.set(rgba, (y * width + x) * 4);
}

function writePair(dir: string, name: string, expected: Buffer, actual: Buffer) {
  writeFileSync(path.join(dir, `${name}-expected.png`), expected);
  writeFileSync(path.join(dir, `${name}-actual.png`), actual);
}

describe('visual diff summary', () => {
  it('reports changed pixels, ratio, and bounding box for a pair', () => {
    const dir = makeTempDir();
    const expected = solidPixels(3, 2, [0, 0, 0, 255]);
    const actual = solidPixels(3, 2, [0, 0, 0, 255]);
    setPixel(actual, 3, 1, 0, [255, 0, 0, 255]);
    setPixel(actual, 3, 2, 1, [0, 255, 0, 255]);
    writePair(dir, 'orders', encodePng(3, 2, expected), encodePng(3, 2, actual));

    const summary = summarizeVisualDiffs(dir);
    expect(summary.directoryExists).toBe(true);
    expect(summary.pairs).toHaveLength(1);
    expect(summary.pairs[0]).toMatchObject({
      name: 'orders',
      expected: { width: 3, height: 2 },
      actual: { width: 3, height: 2 },
      diff: {
        changedPixels: 2,
        comparedPixels: 6,
        ratio: 2 / 6,
        overlapWidth: 3,
        overlapHeight: 2,
        sizeMismatch: false,
        changedBounds: { x: 1, y: 0, width: 2, height: 2 },
      },
    });
    expect(formatVisualDiffSummary(summary)).toBe(
      [
        'orders',
        '  expected: 3x2',
        '  actual: 3x2',
        '  changed: 2/6 px (33.33%)',
        '  bbox: x=1 y=0 w=2 h=2',
      ].join('\n')
    );
  });

  it('reports identical pairs with zero changes and no bounding box', () => {
    const dir = makeTempDir();
    const pixels = solidPixels(2, 2, [10, 20, 30, 255]);
    const png = encodePng(2, 2, pixels);
    writePair(dir, 'same', png, png);

    const [pair] = summarizeVisualDiffs(dir).pairs;
    expect(pair.diff).toMatchObject({
      changedPixels: 0,
      comparedPixels: 4,
      ratio: 0,
      changedBounds: null,
    });
    expect(formatVisualDiffSummary(summarizeVisualDiffs(dir))).toContain('bbox: none');
  });

  it('notes size mismatches and compares the overlapping pixels', () => {
    const dir = makeTempDir();
    const expected = solidPixels(2, 2, [0, 0, 0, 255]);
    const actual = solidPixels(3, 1, [0, 0, 0, 255]);
    setPixel(actual, 3, 1, 0, [255, 255, 255, 255]);
    writePair(dir, 'resized', encodePng(2, 2, expected), encodePng(3, 1, actual));

    const summary = summarizeVisualDiffs(dir);
    expect(summary.pairs[0].diff).toMatchObject({
      changedPixels: 1,
      comparedPixels: 2,
      ratio: 0.5,
      overlapWidth: 2,
      overlapHeight: 1,
      sizeMismatch: true,
      changedBounds: { x: 1, y: 0, width: 1, height: 1 },
    });
    const output = formatVisualDiffSummary(summary);
    expect(output).toContain('expected: 2x2');
    expect(output).toContain('actual: 3x1');
    expect(output).toContain('size mismatch: overlap 2x1');
    expect(output).toContain('changed: 1/2 px (50.00%)');
  });

  it('safely reports missing and corrupt artifacts without throwing', () => {
    const dir = makeTempDir();
    const valid = encodePng(2, 2, solidPixels(2, 2, [0, 0, 0, 255]));
    mkdirSync(path.join(dir, 'nested'), { recursive: true });
    writeFileSync(path.join(dir, 'missing-actual-expected.png'), valid);
    writeFileSync(path.join(dir, 'nested', 'missing-expected-actual.png'), valid);
    writeFileSync(path.join(dir, 'corrupt-expected.png'), Buffer.from('not a png'));
    writeFileSync(path.join(dir, 'corrupt-actual.png'), valid);

    const summary = summarizeVisualDiffs(dir);
    expect(summary.pairs.map((pair) => pair.name)).toEqual([
      'corrupt',
      'missing-actual',
      'nested/missing-expected',
    ]);
    expect(summary.pairs[0]).toMatchObject({
      expectedPath: 'corrupt-expected.png',
      actualPath: 'corrupt-actual.png',
      expectedError: expect.stringContaining('Invalid PNG signature'),
      actual: { width: 2, height: 2 },
    });
    expect(summary.pairs[0].diff).toBeUndefined();
    expect(summary.pairs[1]).toMatchObject({
      actualPath: null,
      expected: { width: 2, height: 2 },
    });
    expect(summary.pairs[2]).toMatchObject({
      expectedPath: null,
      actual: { width: 2, height: 2 },
    });

    const output = formatVisualDiffSummary(summary);
    expect(output).toContain('expected: unreadable (Invalid PNG signature)');
    expect(output).toContain('actual: missing');
    expect(output).toContain('expected: missing');
  });

  it('reports a missing directory and an empty directory clearly', () => {
    const missing = path.join(makeTempDir(), 'does-not-exist');
    const missingSummary = summarizeVisualDiffs(missing);
    expect(missingSummary).toEqual({
      directory: missing,
      directoryExists: false,
      pairs: [],
    });
    expect(formatVisualDiffSummary(missingSummary)).toBe(
      `Visual diff directory not found: ${missing}`
    );

    const empty = makeTempDir();
    expect(formatVisualDiffSummary(summarizeVisualDiffs(empty))).toBe(
      `No visual diff image pairs found in ${empty}`
    );
  });

  it('decodes a known fixture covering every PNG scanline filter', () => {
    const decoded = decodePng(Buffer.from(FILTERED_PNG_BASE64, 'base64'));
    expect(decoded.width).toBe(3);
    expect(decoded.height).toBe(5);
    expect(Buffer.from(decoded.data).toString('base64')).toBe(FILTERED_RGBA_BASE64);
  });

  it('rejects invalid or truncated PNG data cleanly', () => {
    expect(() => decodePng(Buffer.from('not a png'))).toThrow(/Invalid PNG signature/);
    const valid = encodePng(1, 1, solidPixels(1, 1, [0, 0, 0, 255]));
    expect(() => decodePng(valid.subarray(0, 20))).toThrow(/truncated|Invalid PNG/i);
  });
});
