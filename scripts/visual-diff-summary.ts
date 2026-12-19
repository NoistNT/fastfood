/**
 * Summarizes Playwright visual failure artifacts under a directory (default
 * `test-results/`): pairs every `*-expected.png` with `*-actual.png`, reports
 * dimensions, changed pixel count/ratio, and bounding box. Missing or corrupt
 * artifacts are reported without throwing.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface RgbaImage extends ImageDimensions {
  data: Uint8Array;
}

export interface ChangedBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixelDiff {
  changedPixels: number;
  comparedPixels: number;
  ratio: number;
  overlapWidth: number;
  overlapHeight: number;
  sizeMismatch: boolean;
  changedBounds: ChangedBounds | null;
}

export interface VisualDiffPair {
  name: string;
  expectedPath: string | null;
  actualPath: string | null;
  expected?: ImageDimensions;
  actual?: ImageDimensions;
  expectedError?: string;
  actualError?: string;
  diff?: PixelDiff;
}

export interface VisualDiffSummary {
  directory: string;
  directoryExists: boolean;
  pairs: VisualDiffPair[];
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const EXPECTED_SUFFIX = '-expected.png';
const ACTUAL_SUFFIX = '-actual.png';

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function paeth(left: number, above: number, upperLeft: number): number {
  const estimate = left + above - upperLeft;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const upperLeftDistance = Math.abs(estimate - upperLeft);
  if (leftDistance <= aboveDistance && leftDistance <= upperLeftDistance) return left;
  return aboveDistance <= upperLeftDistance ? above : upperLeft;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function decodePng(bytes: Uint8Array): RgbaImage {
  const source = Buffer.from(bytes);
  if (
    source.length < PNG_SIGNATURE.length ||
    PNG_SIGNATURE.some((value, index) => source[index] !== value)
  ) {
    throw new Error('Invalid PNG signature');
  }

  let header: { width: number; height: number; channels: number } | null = null;
  const idatChunks: Buffer[] = [];
  let sawEnd = false;
  let offset = PNG_SIGNATURE.length;

  while (offset < source.length) {
    if (offset + 8 > source.length) throw new Error('Truncated PNG chunk header');
    const length = source.readUInt32BE(offset);
    const type = source.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > source.length) throw new Error(`Truncated PNG ${type} chunk`);
    const expectedCrc = source.readUInt32BE(dataEnd);
    const actualCrc = crc32(source.subarray(offset + 4, dataEnd));
    if (actualCrc !== expectedCrc) throw new Error(`Invalid PNG ${type} chunk checksum`);
    const data = source.subarray(dataStart, dataEnd);
    offset = dataEnd + 4;

    if (type === 'IHDR') {
      if (header) throw new Error('Duplicate PNG IHDR chunk');
      if (data.length !== 13) throw new Error('Invalid PNG IHDR length');
      const width = data.readUInt32BE(0);
      const height = data.readUInt32BE(4);
      const bitDepth = data[8];
      const colorType = data[9];
      const compression = data[10];
      const filter = data[11];
      const interlace = data[12];
      if (width === 0 || height === 0) throw new Error('Invalid PNG dimensions');
      if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth: ${bitDepth}`);
      if (compression !== 0) throw new Error(`Unsupported PNG compression: ${compression}`);
      if (filter !== 0) throw new Error(`Unsupported PNG filter method: ${filter}`);
      if (interlace !== 0) throw new Error('Interlaced PNGs are not supported');
      const channels =
        colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 6 ? 4 : 0;
      if (channels === 0) throw new Error(`Unsupported PNG color type: ${colorType}`);
      header = { width, height, channels };
    } else if (type === 'IDAT') {
      if (!header) throw new Error('PNG IDAT chunk before IHDR');
      idatChunks.push(data);
    } else if (type === 'IEND') {
      sawEnd = true;
      break;
    }
  }

  if (!header) throw new Error('PNG missing IHDR chunk');
  if (!sawEnd) throw new Error('PNG missing IEND chunk');
  if (idatChunks.length === 0) throw new Error('PNG missing IDAT chunk');

  const { width, height, channels } = header;
  const inflated = inflateSync(Buffer.concat(idatChunks));
  const stride = width * channels;
  const expectedLength = height * (stride + 1);
  if (inflated.length !== expectedLength) {
    throw new Error(
      `Unexpected PNG image data length: expected ${expectedLength}, got ${inflated.length}`
    );
  }

  const data = new Uint8Array(width * height * 4);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const sourceOffset = y * (stride + 1);
    const filter = inflated[sourceOffset];
    if (filter > 4) throw new Error(`Unsupported PNG scanline filter: ${filter}`);
    const current = new Uint8Array(stride);
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? current[x - channels] : 0;
      const above = previous[x];
      const upperLeft = x >= channels ? previous[x - channels] : 0;
      const predictor =
        filter === 0
          ? 0
          : filter === 1
            ? left
            : filter === 2
              ? above
              : filter === 3
                ? Math.floor((left + above) / 2)
                : paeth(left, above, upperLeft);
      current[x] = (inflated[sourceOffset + 1 + x] + predictor) & 0xff;
    }
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      const target = rowOffset + x * 4;
      const sourcePixel = x * channels;
      if (channels === 1) {
        data[target] = current[sourcePixel];
        data[target + 1] = current[sourcePixel];
        data[target + 2] = current[sourcePixel];
        data[target + 3] = 255;
      } else if (channels === 2) {
        data[target] = current[sourcePixel];
        data[target + 1] = current[sourcePixel];
        data[target + 2] = current[sourcePixel];
        data[target + 3] = current[sourcePixel + 1];
      } else if (channels === 3) {
        data[target] = current[sourcePixel];
        data[target + 1] = current[sourcePixel + 1];
        data[target + 2] = current[sourcePixel + 2];
        data[target + 3] = 255;
      } else {
        data[target] = current[sourcePixel];
        data[target + 1] = current[sourcePixel + 1];
        data[target + 2] = current[sourcePixel + 2];
        data[target + 3] = current[sourcePixel + 3];
      }
    }
    previous = current;
  }

  return { width, height, data };
}

function diffImages(expected: RgbaImage, actual: RgbaImage): PixelDiff {
  const overlapWidth = Math.min(expected.width, actual.width);
  const overlapHeight = Math.min(expected.height, actual.height);
  let changedPixels = 0;
  let minX = overlapWidth;
  let minY = overlapHeight;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < overlapHeight; y += 1) {
    for (let x = 0; x < overlapWidth; x += 1) {
      const expectedOffset = (y * expected.width + x) * 4;
      const actualOffset = (y * actual.width + x) * 4;
      if (
        expected.data[expectedOffset] !== actual.data[actualOffset] ||
        expected.data[expectedOffset + 1] !== actual.data[actualOffset + 1] ||
        expected.data[expectedOffset + 2] !== actual.data[actualOffset + 2] ||
        expected.data[expectedOffset + 3] !== actual.data[actualOffset + 3]
      ) {
        changedPixels += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  const comparedPixels = overlapWidth * overlapHeight;
  return {
    changedPixels,
    comparedPixels,
    ratio: comparedPixels === 0 ? 0 : changedPixels / comparedPixels,
    overlapWidth,
    overlapHeight,
    sizeMismatch: expected.width !== actual.width || expected.height !== actual.height,
    changedBounds:
      changedPixels > 0
        ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
        : null,
  };
}

function isDirectory(target: string): boolean {
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function listFiles(root: string, relative = ''): string[] {
  const fullPath = relative ? path.join(root, relative) : root;
  const entries = readdirSync(fullPath, { withFileTypes: true });
  entries.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
  return entries.flatMap((entry) => {
    const entryRelative = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return listFiles(root, entryRelative);
    if (entry.isFile()) return [entryRelative];
    return [];
  });
}

export function summarizeVisualDiffs(directory = 'test-results'): VisualDiffSummary {
  if (!isDirectory(directory)) {
    return { directory, directoryExists: false, pairs: [] };
  }

  const candidates = new Map<string, { expectedPath?: string; actualPath?: string }>();
  for (const relativePath of listFiles(directory)) {
    const isExpected = relativePath.endsWith(EXPECTED_SUFFIX);
    const isActual = relativePath.endsWith(ACTUAL_SUFFIX);
    if (!isExpected && !isActual) continue;
    const name = isExpected
      ? relativePath.slice(0, -EXPECTED_SUFFIX.length)
      : relativePath.slice(0, -ACTUAL_SUFFIX.length);
    const candidate = candidates.get(name) ?? {};
    if (isExpected) candidate.expectedPath = relativePath;
    else candidate.actualPath = relativePath;
    candidates.set(name, candidate);
  }

  const pairs: VisualDiffPair[] = [...candidates.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([name, paths]) => {
      const pair: VisualDiffPair = {
        name,
        expectedPath: paths.expectedPath ?? null,
        actualPath: paths.actualPath ?? null,
      };
      let expectedImage: RgbaImage | undefined;
      let actualImage: RgbaImage | undefined;
      if (paths.expectedPath) {
        try {
          expectedImage = decodePng(readFileSync(path.join(directory, paths.expectedPath)));
          pair.expected = { width: expectedImage.width, height: expectedImage.height };
        } catch (error) {
          pair.expectedError = errorMessage(error);
        }
      }
      if (paths.actualPath) {
        try {
          actualImage = decodePng(readFileSync(path.join(directory, paths.actualPath)));
          pair.actual = { width: actualImage.width, height: actualImage.height };
        } catch (error) {
          pair.actualError = errorMessage(error);
        }
      }
      if (expectedImage && actualImage) {
        pair.diff = diffImages(expectedImage, actualImage);
      }
      return pair;
    });

  return { directory, directoryExists: true, pairs };
}

function formatSide(
  label: 'expected' | 'actual',
  filePath: string | null,
  dimensions: ImageDimensions | undefined,
  error: string | undefined
): string {
  if (!filePath) return `  ${label}: missing`;
  if (error) return `  ${label}: unreadable (${error})`;
  if (dimensions) return `  ${label}: ${dimensions.width}x${dimensions.height}`;
  return `  ${label}: unreadable`;
}

export function formatVisualDiffSummary(summary: VisualDiffSummary): string {
  if (!summary.directoryExists) {
    return `Visual diff directory not found: ${summary.directory}`;
  }
  if (summary.pairs.length === 0) {
    return `No visual diff image pairs found in ${summary.directory}`;
  }

  const lines: string[] = [];
  for (const pair of summary.pairs) {
    lines.push(pair.name);
    lines.push(formatSide('expected', pair.expectedPath, pair.expected, pair.expectedError));
    lines.push(formatSide('actual', pair.actualPath, pair.actual, pair.actualError));
    if (pair.diff) {
      if (pair.diff.sizeMismatch) {
        lines.push(`  size mismatch: overlap ${pair.diff.overlapWidth}x${pair.diff.overlapHeight}`);
      }
      lines.push(
        `  changed: ${pair.diff.changedPixels}/${pair.diff.comparedPixels} px (${(
          pair.diff.ratio * 100
        ).toFixed(2)}%)`
      );
      const bounds = pair.diff.changedBounds;
      lines.push(
        bounds
          ? `  bbox: x=${bounds.x} y=${bounds.y} w=${bounds.width} h=${bounds.height}`
          : '  bbox: none'
      );
    }
  }
  return lines.join('\n');
}

const isMain =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const args = process.argv.slice(2);
  if (args.length > 1) {
    console.error('Usage: pnpm visual:diff [directory]');
    process.exit(1);
  }
  const summary = summarizeVisualDiffs(args[0] ?? 'test-results');
  process.stdout.write(`${formatVisualDiffSummary(summary)}\n`);
}
