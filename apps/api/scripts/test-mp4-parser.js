const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { MAX_VIDEO_BYTES } = require("../dist/lib/video-storage.js");
const { parseMp4 } = require("../dist/lib/mp4-parser.js");

function u16(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16BE(value);
  return buffer;
}

function u32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value);
  return buffer;
}

function box(type, payload) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(payload.length + 8, 0);
  header.write(type, 4, 4, "ascii");
  return Buffer.concat([header, payload]);
}

function largeBox(type, payload) {
  const header = Buffer.alloc(16);
  header.writeUInt32BE(1, 0);
  header.write(type, 4, 4, "ascii");
  header.writeBigUInt64BE(BigInt(payload.length + 16), 8);
  return Buffer.concat([header, payload]);
}

function zeroSizeBox(type, payload) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(0, 0);
  header.write(type, 4, 4, "ascii");
  return Buffer.concat([header, payload]);
}

function descriptor(tag, payload) {
  assert(payload.length < 128, "fixture descriptors use one-byte lengths");
  return Buffer.concat([Buffer.from([tag, payload.length]), payload]);
}

function fileType(major = "isom", compatible = ["isom", "mp42"]) {
  const brands = Buffer.concat(compatible.map((brand) => Buffer.from(brand, "ascii")));
  return box("ftyp", Buffer.concat([Buffer.from(major, "ascii"), u32(0), brands]));
}

function movieHeader({ version = 0, timescale = 1000, duration = 5000 } = {}) {
  const payload = Buffer.alloc(version === 0 ? 100 : 112);
  payload[0] = version;
  if (version === 0) {
    payload.writeUInt32BE(timescale, 12);
    payload.writeUInt32BE(duration, 16);
  } else {
    payload.writeUInt32BE(timescale, 20);
    payload.writeBigUInt64BE(BigInt(duration), 24);
  }
  return box("mvhd", payload);
}

function trackHeader({ trackId = 1, width = 1920, height = 1080, duration = 5000 } = {}) {
  const payload = Buffer.alloc(84);
  payload.writeUInt32BE(trackId, 12);
  payload.writeUInt32BE(duration, 20);
  payload.writeInt32BE(0x00010000, 40);
  payload.writeInt32BE(0x00010000, 56);
  payload.writeUInt32BE(width * 65536, 76);
  payload.writeUInt32BE(height * 65536, 80);
  return box("tkhd", payload);
}

function mediaHeader({ version = 0, timescale = 1000, duration = 5000 } = {}) {
  const payload = Buffer.alloc(version === 0 ? 24 : 36);
  payload[0] = version;
  if (version === 0) {
    payload.writeUInt32BE(timescale, 12);
    payload.writeUInt32BE(duration, 16);
  } else {
    payload.writeUInt32BE(timescale, 20);
    payload.writeBigUInt64BE(BigInt(duration), 24);
  }
  return box("mdhd", payload);
}

function handler(type) {
  const payload = Buffer.alloc(24);
  payload.write(type, 8, 4, "ascii");
  return box("hdlr", payload);
}

function avcConfiguration() {
  return Buffer.from([1, 66, 0, 30, 0xff, 0xe1, 0, 4, 0x67, 0x42, 0, 30, 1, 0, 2, 0x68, 0xce]);
}

function audioEsds(objectType = 0x40) {
  const specific = descriptor(0x05, Buffer.from([0x12, 0x10]));
  const decoderBody = Buffer.concat([
    Buffer.from([objectType, 0x15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    specific,
  ]);
  const esBody = Buffer.concat([
    Buffer.from([0, 1, 0]),
    descriptor(0x04, decoderBody),
    descriptor(0x06, Buffer.from([2])),
  ]);
  return box("esds", Buffer.concat([Buffer.alloc(4), descriptor(0x03, esBody)]));
}

function sampleEntry(type, fixedPayload, childBoxes) {
  return box(type, Buffer.concat([fixedPayload, ...childBoxes]));
}

function sampleDescription(handlerType, options = {}) {
  const fixed = Buffer.alloc(handlerType === "vide" ? 78 : 28);
  if (handlerType === "vide") {
    fixed.writeUInt16BE(options.width ?? 1920, 24);
    fixed.writeUInt16BE(options.height ?? 1080, 26);
  } else {
    fixed.writeUInt16BE(2, 16);
    fixed.writeUInt16BE(16, 18);
  }
  const entry = handlerType === "vide"
    ? sampleEntry(options.videoEntryType ?? "avc1", fixed, [box("avcC", avcConfiguration())])
    : sampleEntry("mp4a", fixed, [audioEsds(options.audioObjectType ?? 0x40)]);
  const header = Buffer.alloc(8);
  header.writeUInt32BE(1, 4);
  return box("stsd", Buffer.concat([header, entry]));
}

function track(type, options = {}) {
  const width = options.width ?? 1920;
  const height = options.height ?? 1080;
  const description = sampleDescription(type, options);
  const stbl = box("stbl", description);
  const minf = box("minf", stbl);
  const mdia = box("mdia", Buffer.concat([
    mediaHeader(options.mediaHeader),
    handler(type),
    minf,
  ]));
  return box("trak", Buffer.concat([
    trackHeader({ trackId: type === "vide" ? 1 : 2, width: type === "vide" ? width : 0, height: type === "vide" ? height : 0, duration: options.trackDuration ?? 5000 }),
    mdia,
  ]));
}

function movie(options = {}) {
  const children = [
    movieHeader(options.movieHeader),
    track("vide", options.video),
  ];
  if (options.audio) children.push(track("soun", options.audio));
  if (options.fragmented) children.push(box("mvex", Buffer.alloc(0)));
  return box("moov", Buffer.concat(children));
}

function fixture(options = {}) {
  const ftyp = fileType(options.majorBrand, options.compatibleBrands);
  const moov = movie(options);
  const mdat = options.largeMdat
    ? largeBox("mdat", Buffer.from("sample-data"))
    : options.zeroSizeMdat
      ? zeroSizeBox("mdat", Buffer.from("sample-data"))
      : box("mdat", Buffer.from("sample-data"));
  const mediaBeforeMovie = options.moovAfterMdat ? [mdat, moov] : [moov, mdat];
  return Buffer.concat([ftyp, ...mediaBeforeMovie]);
}

async function main() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "jogja-mp4-parser-"));
  let number = 0;
  const writeFixture = async (buffer, suffix = "") => {
    const filePath = path.join(directory, `case-${++number}${suffix}.mp4`);
    await fs.promises.writeFile(filePath, buffer);
    return filePath;
  };
  const accepted = async (name, buffer, verify) => {
    const filePath = await writeFixture(buffer);
    const metadata = await parseMp4(filePath, MAX_VIDEO_BYTES);
    verify(metadata);
    console.log(`PASS ${name}`);
  };
  const rejected = async (name, buffer, expectedMessage) => {
    const filePath = await writeFixture(buffer);
    await assert.rejects(() => parseMp4(filePath, MAX_VIDEO_BYTES), (error) => {
      assert.match(error.message, expectedMessage);
      return true;
    });
    console.log(`PASS ${name}`);
  };

  try {
    await accepted("H.264 + AAC metadata", fixture({ audio: {} }), (metadata) => {
      assert.deepStrictEqual(metadata, {
        durationSeconds: 5,
        width: 1920,
        height: 1080,
        videoCodec: "h264",
        audioCodec: "aac",
        validator: "builtin-mp4-parser",
      });
    });
    await accepted("H.264 without audio", fixture(), (metadata) => {
      assert.strictEqual(metadata.audioCodec, null);
      assert.strictEqual(metadata.videoCodec, "h264");
    });
    await rejected("text renamed to MP4", Buffer.from("not an mp4 file"), /ftyp|Ukuran file MP4/);

    const shiftedOffset = fixture();
    shiftedOffset.writeUInt32BE(shiftedOffset.readUInt32BE(0) + 100, 0);
    await rejected("corrupt ftyp size invalidates following box structure", shiftedOffset, /Tipe box MP4 tidak valid|melewati batas|terpotong/);

    const truncatedAtEof = fixture().subarray(0, fixture().length - 3);
    await rejected("box size extending past EOF is rejected", truncatedAtEof, /melewati batas parent/);

    await rejected("non-H.264 video entry", fixture({ video: { videoEntryType: "hvc1" } }), /H\.264/);
    await rejected("non-AAC audio object type", fixture({ audio: { audioObjectType: 0x69 } }), /AAC/);

    await accepted("moov after mdat", fixture({ moovAfterMdat: true }), (metadata) => {
      assert.strictEqual(metadata.durationSeconds, 5);
    });
    await accepted("64-bit largesize box", fixture({ largeMdat: true }), (metadata) => {
      assert.strictEqual(metadata.width, 1920);
    });
    await accepted("zero-sized final mdat", fixture({ zeroSizeMdat: true }), (metadata) => {
      assert.strictEqual(metadata.height, 1080);
    });

    await rejected("unsupported QuickTime brand", fixture({ majorBrand: "qt  ", compatibleBrands: ["qt  "] }), /Brand MP4 tidak didukung/);
    await rejected("fragmented MP4", fixture({ fragmented: true }), /Fragmented MP4/);
    await rejected("zero movie timescale", fixture({ movieHeader: { timescale: 0 } }), /Timescale/);
    await rejected("zero video dimension", fixture({ video: { width: 0 } }), /Dimensi/);

    console.log(`Parser tests passed: ${number}; fixture directory cleaned`);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
