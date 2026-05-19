import { deflateSync } from "node:zlib";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const root = process.cwd();
const buildRoot = resolve(root, "build");
const iconsetRoot = resolve(buildRoot, "icons");
const pngSizes = [16, 32, 48, 64, 128, 256, 512, 1024];
const icnsTypes = new Map([
  [16, "icp4"],
  [32, "icp5"],
  [64, "icp6"],
  [128, "ic07"],
  [256, "ic08"],
  [512, "ic09"],
  [1024, "ic10"]
]);

function clamp(value, min = 0, max = 255) {
  return Math.max(min, Math.min(max, value));
}

function rgba(hex, alpha = 255) {
  const normalized = hex.replace("#", "");
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
    alpha
  ];
}

function mix(left, right, amount) {
  return left.map((channel, index) => Math.round(channel + (right[index] - channel) * amount));
}

function over(bottom, top) {
  const topAlpha = top[3] / 255;
  const bottomAlpha = bottom[3] / 255;
  const outAlpha = topAlpha + bottomAlpha * (1 - topAlpha);

  if (outAlpha <= 0) {
    return [0, 0, 0, 0];
  }

  return [
    Math.round((top[0] * topAlpha + bottom[0] * bottomAlpha * (1 - topAlpha)) / outAlpha),
    Math.round((top[1] * topAlpha + bottom[1] * bottomAlpha * (1 - topAlpha)) / outAlpha),
    Math.round((top[2] * topAlpha + bottom[2] * bottomAlpha * (1 - topAlpha)) / outAlpha),
    Math.round(outAlpha * 255)
  ];
}

function roundedRectCoverage(x, y, left, top, right, bottom, radius) {
  const centerX = x < left + radius ? left + radius : x > right - radius ? right - radius : x;
  const centerY = y < top + radius ? top + radius : y > bottom - radius ? bottom - radius : y;
  const distance = Math.hypot(x - centerX, y - centerY);
  return clamp(radius - distance + 0.5, 0, 1);
}

function rectCoverage(x, y, left, top, right, bottom) {
  return x >= left && x <= right && y >= top && y <= bottom ? 1 : 0;
}

function triangleCoverage(x, y, ax, ay, bx, by, cx, cy) {
  const denominator = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  const alpha = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / denominator;
  const beta = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / denominator;
  const gamma = 1 - alpha - beta;
  return alpha >= 0 && beta >= 0 && gamma >= 0 ? 1 : 0;
}

function segmentCoverage(x, y, ax, ay, bx, by, width) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : clamp(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0, 1);
  const nearestX = ax + t * dx;
  const nearestY = ay + t * dy;
  const distance = Math.hypot(x - nearestX, y - nearestY);
  return clamp(width / 2 - distance + 0.5, 0, 1);
}

function paint(base, coverage, color) {
  if (coverage <= 0) {
    return base;
  }

  return over(base, [color[0], color[1], color[2], Math.round(color[3] * coverage)]);
}

function sampleIcon(x, y, size) {
  let color = [0, 0, 0, 0];
  const baseCoverage = roundedRectCoverage(x, y, size * 0.04, size * 0.04, size * 0.96, size * 0.96, size * 0.2);

  if (baseCoverage > 0) {
    const gradient = mix(rgba("#16202a"), rgba("#116149"), y / size);
    color = paint(color, baseCoverage, gradient);
    color = paint(color, rectCoverage(x, y, size * 0.07, size * 0.7, size * 0.93, size * 0.96), rgba("#0a302f", 90));
    color = paint(
      color,
      triangleCoverage(x, y, size * 0.58, size * 0.04, size * 0.96, size * 0.04, size * 0.96, size * 0.46),
      rgba("#24c47e", 52)
    );
  }

  const paperLeft = size * 0.29;
  const paperTop = size * 0.15;
  const paperRight = size * 0.74;
  const paperBottom = size * 0.81;
  const paperCoverage = roundedRectCoverage(x, y, paperLeft, paperTop, paperRight, paperBottom, size * 0.035);
  color = paint(color, paperCoverage, rgba("#f7f6ef", 245));
  color = paint(color, roundedRectCoverage(x, y, paperLeft, paperTop, paperRight, paperBottom, size * 0.035), rgba("#ffffff", 46));

  const fold = triangleCoverage(x, y, size * 0.61, paperTop, paperRight, paperTop, paperRight, size * 0.29);
  color = paint(color, fold, rgba("#d8eee3", 230));
  color = paint(color, segmentCoverage(x, y, size * 0.61, paperTop, paperRight, size * 0.29, size * 0.018), rgba("#0d392f", 70));

  const lineColor = rgba("#18313a", 210);
  for (const [lineY, lineWidth] of [
    [0.39, 0.31],
    [0.47, 0.27],
    [0.55, 0.32],
    [0.63, 0.22]
  ]) {
    color = paint(
      color,
      roundedRectCoverage(x, y, size * 0.36, size * lineY, size * (0.36 + lineWidth), size * (lineY + 0.018), size * 0.008),
      lineColor
    );
  }

  const stroke = size * 0.055;
  const sigColor = rgba("#0ea96e", 245);
  color = paint(color, segmentCoverage(x, y, size * 0.37, size * 0.25, size * 0.56, size * 0.25, stroke), sigColor);
  color = paint(color, segmentCoverage(x, y, size * 0.37, size * 0.25, size * 0.49, size * 0.34, stroke), sigColor);
  color = paint(color, segmentCoverage(x, y, size * 0.49, size * 0.34, size * 0.37, size * 0.43, stroke), sigColor);
  color = paint(color, segmentCoverage(x, y, size * 0.37, size * 0.43, size * 0.57, size * 0.43, stroke), sigColor);

  const checkColor = rgba("#1fcf86", 255);
  color = paint(color, segmentCoverage(x, y, size * 0.47, size * 0.76, size * 0.56, size * 0.84, size * 0.05), checkColor);
  color = paint(color, segmentCoverage(x, y, size * 0.56, size * 0.84, size * 0.77, size * 0.62, size * 0.05), checkColor);

  return color;
}

function rasterizeIcon(size) {
  const samples = size <= 64 ? 4 : 3;
  const data = Buffer.alloc(size * size * 4);
  let offset = 0;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let color = [0, 0, 0, 0];
      for (let sampleY = 0; sampleY < samples; sampleY += 1) {
        for (let sampleX = 0; sampleX < samples; sampleX += 1) {
          color = over(color, sampleIcon(x + (sampleX + 0.5) / samples, y + (sampleY + 0.5) / samples, size));
        }
      }

      data[offset] = color[0];
      data[offset + 1] = color[1];
      data[offset + 2] = color[2];
      data[offset + 3] = color[3];
      offset += 4;
    }
  }

  return data;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let index = 0; index < 8; index += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function encodePng(width, height, rgbaData) {
  const scanlineLength = width * 4 + 1;
  const scanlines = Buffer.alloc(scanlineLength * height);

  for (let y = 0; y < height; y += 1) {
    const scanlineOffset = y * scanlineLength;
    scanlines[scanlineOffset] = 0;
    rgbaData.copy(scanlines, scanlineOffset + 1, y * width * 4, (y + 1) * width * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function encodeIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + images.length * 16;
  for (const image of images) {
    const entry = Buffer.alloc(16);
    entry[0] = image.size >= 256 ? 0 : image.size;
    entry[1] = image.size >= 256 ? 0 : image.size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(image.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += image.data.length;
  }

  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

function encodeIcns(images) {
  const chunks = images.map((image) => {
    const type = icnsTypes.get(image.size);
    if (!type) {
      throw new Error(`No ICNS type for ${image.size}px icon.`);
    }

    const chunkHeader = Buffer.alloc(8);
    chunkHeader.write(type, 0, 4, "ascii");
    chunkHeader.writeUInt32BE(image.data.length + 8, 4);
    return Buffer.concat([chunkHeader, image.data]);
  });
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(8);
  header.write("icns", 0, 4, "ascii");
  header.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([header, body]);
}

async function writeIcon(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
}

async function main() {
  await rm(iconsetRoot, { recursive: true, force: true });
  await mkdir(iconsetRoot, { recursive: true });

  const images = [];
  for (const size of pngSizes) {
    const png = encodePng(size, size, rasterizeIcon(size));
    images.push({ size, data: png });
    await writeIcon(resolve(iconsetRoot, `${size}x${size}.png`), png);
  }

  await writeIcon(resolve(buildRoot, "icon.png"), images.find((image) => image.size === 1024).data);
  await writeIcon(resolve(buildRoot, "icon.ico"), encodeIco(images.filter((image) => [16, 32, 48, 64, 128, 256].includes(image.size))));
  await writeIcon(resolve(buildRoot, "icon.icns"), encodeIcns(images.filter((image) => icnsTypes.has(image.size))));

  console.log("Generated ScholarTeX release icons.");
}

await main();
