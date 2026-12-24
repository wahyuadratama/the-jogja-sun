import fs from "fs";
import { FileHandle } from "fs/promises";
import type { VideoMetadata } from "./video-storage";

const MAX_BOX_COUNT = 100_000;
const MAX_BOX_DEPTH = 12;
const MAX_METADATA_READ = 1024 * 1024;
const MAX_DURATION_SECONDS = 7 * 24 * 60 * 60;
const MAX_TRACK_DURATION_DELTA_SECONDS = 2;
const MAX_DIMENSION = 16_384;
const SUPPORTED_BRANDS = new Set(["isom", "iso2", "avc1", "mp41", "mp42"]);

interface Mp4Box {
  type: string;
  offset: number;
  size: number;
  headerSize: number;
  payloadOffset: number;
  end: number;
}

interface MovieHeader {
  timescale: number;
  durationSeconds: number;
}

interface TrackHeader {
  trackId: number;
  durationSeconds: number;
  displayWidth: number;
  displayHeight: number;
  rotated90: boolean;
}

interface MediaHeader {
  durationSeconds: number;
}

interface SampleDescription {
  width: number;
  height: number;
  codec: "h264" | "aac";
}

interface TrackMetadata {
  handler: "vide" | "soun";
  durationSeconds: number;
  trackHeader: TrackHeader;
  sample: SampleDescription;
}

class Mp4Parser {
  private boxCount = 0;

  constructor(private readonly file: FileHandle, private readonly fileSize: number) {}

  async parse(): Promise<VideoMetadata> {
    const topLevel: Mp4Box[] = [];
    let offset = 0;
    while (offset < this.fileSize) {
      const box = await this.readBox(offset, this.fileSize, 0, true);
      topLevel.push(box);
      offset = box.end;
    }

    if (topLevel[0]?.type !== "ftyp") throw new Error("Box ftyp harus menjadi box MP4 pertama");
    if (topLevel.filter((box) => box.type === "ftyp").length !== 1) throw new Error("MP4 harus memiliki tepat satu box ftyp");
    await this.validateFileType(topLevel[0]);

    if (topLevel.some((box) => box.type === "moof" || box.type === "mfra")) {
      throw new Error("Fragmented MP4 belum didukung; ekspor MP4 biasa atau gunakan embed");
    }
    const movieBoxes = topLevel.filter((box) => box.type === "moov");
    if (movieBoxes.length !== 1) throw new Error("MP4 harus memiliki tepat satu box moov");
    if (!topLevel.some((box) => box.type === "mdat")) throw new Error("Box mdat tidak ditemukan");

    const movie = await this.parseMovie(movieBoxes[0]);
    const videoTracks = movie.tracks.filter((track) => track.handler === "vide");
    const audioTracks = movie.tracks.filter((track) => track.handler === "soun");
    if (videoTracks.length !== 1) throw new Error("MP4 harus memiliki tepat satu track video");
    if (audioTracks.length > 1) throw new Error("MP4 dengan lebih dari satu track audio belum didukung");

    const video = videoTracks[0];
    if (Math.abs(video.durationSeconds - movie.header.durationSeconds) > MAX_TRACK_DURATION_DELTA_SECONDS ||
        Math.abs(video.trackHeader.durationSeconds - movie.header.durationSeconds) > MAX_TRACK_DURATION_DELTA_SECONDS) {
      throw new Error("Durasi track video tidak konsisten dengan durasi film (toleransi 2 detik)");
    }
    if (audioTracks.length &&
        audioTracks[0].durationSeconds > movie.header.durationSeconds + MAX_TRACK_DURATION_DELTA_SECONDS) {
      throw new Error("Durasi track audio tidak konsisten dengan durasi film");
    }

    return {
      durationSeconds: movie.header.durationSeconds,
      width: video.sample.width,
      height: video.sample.height,
      videoCodec: "h264",
      audioCodec: audioTracks.length ? "aac" : null,
      validator: "builtin-mp4-parser",
    };
  }

  private async readBox(offset: number, parentEnd: number, depth: number, topLevel = false): Promise<Mp4Box> {
    if (depth > MAX_BOX_DEPTH) throw new Error("Struktur MP4 terlalu dalam");
    if (++this.boxCount > MAX_BOX_COUNT) throw new Error("MP4 memiliki terlalu banyak box");
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(parentEnd) ||
        offset < 0 || parentEnd > this.fileSize || offset + 8 > parentEnd) {
      throw new Error("Box MP4 terpotong atau melewati batas parent");
    }

    const header = await this.readAt(offset, 8);
    const shortSize = header.readUInt32BE(0);
    const type = header.toString("ascii", 4, 8);
    if (!/^[\x20-\x7e]{4}$/.test(type)) throw new Error("Tipe box MP4 tidak valid");

    let headerSize = 8;
    let size: number;
    if (shortSize === 1) {
      if (offset + 16 > parentEnd) throw new Error(`Header largesize box ${type} terpotong`);
      const extended = await this.readAt(offset + 8, 8);
      const bigSize = extended.readBigUInt64BE(0);
      if (bigSize > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`Ukuran box ${type} terlalu besar`);
      size = Number(bigSize);
      headerSize = 16;
    } else if (shortSize === 0) {
      if (!topLevel || type !== "mdat" || parentEnd !== this.fileSize) {
        throw new Error("Ukuran box 0 hanya didukung untuk mdat terakhir di tingkat teratas");
      }
      size = parentEnd - offset;
    } else {
      size = shortSize;
    }

    if (!Number.isSafeInteger(size) || size < headerSize || offset + size > parentEnd) {
      throw new Error(`Ukuran box ${type} tidak valid atau melewati batas parent`);
    }
    return { type, offset, size, headerSize, payloadOffset: offset + headerSize, end: offset + size };
  }

  private async readChildren(parent: Mp4Box, depth: number): Promise<Mp4Box[]> {
    const boxes: Mp4Box[] = [];
    let offset = parent.payloadOffset;
    while (offset < parent.end) {
      const child = await this.readBox(offset, parent.end, depth + 1);
      boxes.push(child);
      offset = child.end;
    }
    if (offset !== parent.end) throw new Error(`Isi box ${parent.type} tidak membentuk box yang valid`);
    return boxes;
  }

  private async readAt(offset: number, length: number): Promise<Buffer> {
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) ||
        offset < 0 || length < 0 || length > MAX_METADATA_READ || offset + length > this.fileSize) {
      throw new Error("Rentang metadata MP4 di luar batas");
    }
    const buffer = Buffer.alloc(length);
    let read = 0;
    while (read < length) {
      const result = await this.file.read(buffer, read, length - read, offset + read);
      if (result.bytesRead === 0) throw new Error("Metadata MP4 terpotong");
      read += result.bytesRead;
    }
    return buffer;
  }

  private async readPayload(box: Mp4Box, maximum = MAX_METADATA_READ): Promise<Buffer> {
    const length = box.size - box.headerSize;
    if (length > maximum) throw new Error(`Metadata box ${box.type} terlalu besar`);
    return this.readAt(box.payloadOffset, length);
  }

  private async validateFileType(box: Mp4Box): Promise<void> {
    const payload = await this.readPayload(box, 4096);
    if (payload.length < 12 || (payload.length - 8) % 4 !== 0) {
      throw new Error("Box ftyp MP4 tidak lengkap");
    }
    const majorBrand = payload.toString("ascii", 0, 4);
    const compatibleBrands: string[] = [];
    for (let offset = 8; offset < payload.length; offset += 4) {
      compatibleBrands.push(payload.toString("ascii", offset, offset + 4));
    }
    if (!SUPPORTED_BRANDS.has(majorBrand) || !compatibleBrands.some((brand) => SUPPORTED_BRANDS.has(brand))) {
      throw new Error("Brand MP4 tidak didukung; gunakan MP4 ISO/AVC (isom, iso2, avc1, mp41, atau mp42)");
    }
  }

  private async parseMovie(box: Mp4Box): Promise<{ header: MovieHeader; tracks: TrackMetadata[] }> {
    const children = await this.readChildren(box, 1);
    if (children.some((child) => child.type === "mvex")) {
      throw new Error("Fragmented MP4 (mvex) belum didukung; ekspor MP4 biasa atau gunakan embed");
    }
    const headers = children.filter((child) => child.type === "mvhd");
    if (headers.length !== 1) throw new Error("Box mvhd harus muncul tepat satu kali");
    const header = await this.parseMovieHeader(headers[0]);
    const tracks = await Promise.all(children.filter((child) => child.type === "trak")
      .map((track) => this.parseTrack(track, header.timescale)));
    const trackIds = tracks.map((track) => track.trackHeader.trackId);
    if (new Set(trackIds).size !== trackIds.length) throw new Error("track_ID MP4 harus unik");
    return { header, tracks };
  }

  private async parseMovieHeader(box: Mp4Box): Promise<MovieHeader> {
    const payload = await this.readPayload(box, 128);
    if (payload.length < 20) throw new Error("Box mvhd terpotong");
    const version = payload[0];
    let timescale: number;
    let durationTicks: bigint;
    if (version === 0) {
      timescale = payload.readUInt32BE(12);
      durationTicks = BigInt(payload.readUInt32BE(16));
    } else if (version === 1) {
      if (payload.length < 32) throw new Error("Box mvhd versi 1 terpotong");
      timescale = payload.readUInt32BE(20);
      durationTicks = payload.readBigUInt64BE(24);
    } else {
      throw new Error("Versi box mvhd tidak didukung");
    }
    return { timescale, durationSeconds: this.durationSeconds(durationTicks, timescale, "mvhd") };
  }

  private async parseTrack(box: Mp4Box, movieTimescale: number): Promise<TrackMetadata> {
    const children = await this.readChildren(box, 2);
    const tkhdBoxes = children.filter((child) => child.type === "tkhd");
    const mdiaBoxes = children.filter((child) => child.type === "mdia");
    if (tkhdBoxes.length !== 1 || mdiaBoxes.length !== 1) throw new Error("Track harus memiliki tepat satu tkhd dan mdia");
    const trackHeader = await this.parseTrackHeader(tkhdBoxes[0], movieTimescale);
    const media = await this.parseMedia(mdiaBoxes[0]);
    if (media.handler !== "vide" && media.handler !== "soun") {
      throw new Error(`Track ${media.handler} tidak didukung; hapus track non-video/audio`);
    }
    const sample = await this.parseSampleDescription(media.sampleDescription, media.handler);
    if (media.handler === "vide") {
      this.validateDimensions(trackHeader, sample);
    }
    return { handler: media.handler, durationSeconds: media.header.durationSeconds, trackHeader, sample };
  }

  private async parseTrackHeader(box: Mp4Box, movieTimescale: number): Promise<TrackHeader> {
    const payload = await this.readPayload(box, 128);
    const version = payload[0];
    let durationTicks: bigint;
    let matrixOffset: number;
    let widthOffset: number;
    let trackId: number;
    if (version === 0) {
      if (payload.length < 84) throw new Error("Box tkhd versi 0 terpotong");
      trackId = payload.readUInt32BE(12);
      durationTicks = BigInt(payload.readUInt32BE(20));
      matrixOffset = 40;
      widthOffset = 76;
    } else if (version === 1) {
      if (payload.length < 96) throw new Error("Box tkhd versi 1 terpotong");
      trackId = payload.readUInt32BE(20);
      durationTicks = payload.readBigUInt64BE(28);
      matrixOffset = 52;
      widthOffset = 88;
    } else {
      throw new Error("Versi box tkhd tidak didukung");
    }
    if (trackId === 0) throw new Error("track_ID harus positif");
    const durationSeconds = this.durationSeconds(durationTicks, movieTimescale, "tkhd");
    const displayWidth = payload.readUInt32BE(widthOffset) / 65536;
    const displayHeight = payload.readUInt32BE(widthOffset + 4) / 65536;
    const a = payload.readInt32BE(matrixOffset) / 65536;
    const b = payload.readInt32BE(matrixOffset + 4) / 65536;
    const c = payload.readInt32BE(matrixOffset + 12) / 65536;
    const d = payload.readInt32BE(matrixOffset + 16) / 65536;
    const rotated90 = Math.abs(a) < 0.01 && Math.abs(d) < 0.01 &&
      Math.abs(Math.abs(b) - 1) < 0.01 && Math.abs(Math.abs(c) - 1) < 0.01;
    return { trackId, durationSeconds, displayWidth, displayHeight, rotated90 };
  }

  private async parseMedia(box: Mp4Box): Promise<{
    header: MediaHeader;
    handler: string;
    sampleDescription: Mp4Box;
  }> {
    const children = await this.readChildren(box, 3);
    const mdhdBoxes = children.filter((child) => child.type === "mdhd");
    const hdlrBoxes = children.filter((child) => child.type === "hdlr");
    const minfBoxes = children.filter((child) => child.type === "minf");
    if (mdhdBoxes.length !== 1 || hdlrBoxes.length !== 1 || minfBoxes.length !== 1) {
      throw new Error("mdia harus memiliki tepat satu mdhd, hdlr, dan minf");
    }
    const header = await this.parseMediaHeader(mdhdBoxes[0]);
    const handler = await this.parseHandler(hdlrBoxes[0]);
    const sampleDescription = await this.parseMediaInformation(minfBoxes[0]);
    return { header, handler, sampleDescription };
  }

  private async parseMediaHeader(box: Mp4Box): Promise<MediaHeader> {
    const payload = await this.readPayload(box, 128);
    if (payload.length < 20) throw new Error("Box mdhd terpotong");
    const version = payload[0];
    let timescale: number;
    let durationTicks: bigint;
    if (version === 0) {
      timescale = payload.readUInt32BE(12);
      durationTicks = BigInt(payload.readUInt32BE(16));
    } else if (version === 1) {
      if (payload.length < 32) throw new Error("Box mdhd versi 1 terpotong");
      timescale = payload.readUInt32BE(20);
      durationTicks = payload.readBigUInt64BE(24);
    } else {
      throw new Error("Versi box mdhd tidak didukung");
    }
    return { durationSeconds: this.durationSeconds(durationTicks, timescale, "mdhd") };
  }

  private async parseHandler(box: Mp4Box): Promise<string> {
    const payload = await this.readPayload(box, 1024);
    if (payload.length < 12 || payload[0] !== 0) throw new Error("Box hdlr tidak valid");
    return payload.toString("ascii", 8, 12);
  }

  private async parseMediaInformation(box: Mp4Box): Promise<Mp4Box> {
    const children = await this.readChildren(box, 4);
    const sampleTables = children.filter((child) => child.type === "stbl");
    if (sampleTables.length !== 1) throw new Error("minf harus memiliki tepat satu stbl");
    const sampleTableChildren = await this.readChildren(sampleTables[0], 5);
    const descriptions = sampleTableChildren.filter((child) => child.type === "stsd");
    if (descriptions.length !== 1) throw new Error("stbl harus memiliki tepat satu stsd");
    return descriptions[0];
  }

  private async parseSampleDescription(box: Mp4Box, handler: string): Promise<SampleDescription> {
    const payload = await this.readAt(box.payloadOffset, Math.min(box.size - box.headerSize, 8));
    if (payload.length < 8 || payload[0] !== 0) throw new Error("Box stsd tidak valid");
    const entryCount = payload.readUInt32BE(4);
    if (entryCount !== 1) throw new Error("stsd harus memiliki tepat satu sample entry");
    const entryOffset = box.payloadOffset + 8;
    const entry = await this.readBox(entryOffset, box.end, 6);
    if (entry.end !== box.end) throw new Error("Isi stsd memiliki data sisa yang tidak valid");
    const expectedType = handler === "vide" ? "avc1" : "mp4a";
    if (entry.type !== expectedType) {
      if (handler === "vide") throw new Error("Codec video harus H.264 (avc1); konversi video atau gunakan embed");
      throw new Error("Codec audio harus AAC (mp4a); konversi audio atau gunakan embed");
    }

    if (handler === "vide") {
      const fixed = await this.readAt(entry.payloadOffset, 78);
      const width = fixed.readUInt16BE(24);
      const height = fixed.readUInt16BE(26);
      this.validateDimensionValues(width, height);
      const children = await this.readSampleEntryChildren(entry, 78);
      const avcConfigurations = children.filter((child) => child.type === "avcC");
      if (avcConfigurations.length !== 1) throw new Error("Sample entry avc1 harus memiliki tepat satu avcC");
      await this.validateAvcConfiguration(avcConfigurations[0]);
      return { width, height, codec: "h264" };
    }

    const children = await this.readSampleEntryChildren(entry, 28);
    const audioConfigurations = children.filter((child) => child.type === "esds");
    if (audioConfigurations.length !== 1) throw new Error("Sample entry mp4a harus memiliki tepat satu esds");
    await this.validateAudioConfiguration(audioConfigurations[0]);
    return { width: 0, height: 0, codec: "aac" };
  }

  private async readSampleEntryChildren(entry: Mp4Box, fixedPayloadLength: number): Promise<Mp4Box[]> {
    if (entry.size - entry.headerSize < fixedPayloadLength) {
      throw new Error(`Sample entry ${entry.type} terpotong`);
    }
    const parent = { ...entry, payloadOffset: entry.payloadOffset + fixedPayloadLength };
    return this.readChildren(parent, 7);
  }

  private async validateAvcConfiguration(box: Mp4Box): Promise<void> {
    const payload = await this.readPayload(box);
    if (payload.length < 7 || payload[0] !== 1) throw new Error("Box avcC H.264 hilang atau terpotong");
    if ((payload[4] & 0xfc) !== 0xfc || (payload[4] & 0x03) === 2 || (payload[5] & 0xe0) !== 0xe0) {
      throw new Error("Field reserved pada avcC tidak valid");
    }
    let offset = 5;
    const spsCount = payload[offset++] & 0x1f;
    if (spsCount === 0) throw new Error("Konfigurasi avcC tidak memiliki SPS");
    for (let index = 0; index < spsCount; index++) offset = this.skipLengthPrefixedNal(payload, offset, 7, 4);
    if (offset >= payload.length) throw new Error("Box avcC tidak memiliki daftar PPS");
    const ppsCount = payload[offset++];
    if (ppsCount === 0) throw new Error("Konfigurasi avcC tidak memiliki PPS");
    for (let index = 0; index < ppsCount; index++) offset = this.skipLengthPrefixedNal(payload, offset, 8, 1);

    const profile = payload[1];
    const extendedProfiles = new Set([44, 83, 86, 100, 110, 118, 122, 128, 134, 135, 138, 139, 144, 244]);
    if (offset < payload.length && extendedProfiles.has(profile)) {
      if (offset + 4 > payload.length || (payload[offset] & 0xfc) !== 0xfc ||
          (payload[offset + 1] & 0xf8) !== 0xf8 || (payload[offset + 2] & 0xf8) !== 0xf8) {
        throw new Error("Ekstensi avcC terpotong atau tidak valid");
      }
      offset += 3;
      const extensionCount = payload[offset++];
      for (let index = 0; index < extensionCount; index++) offset = this.skipLengthPrefixedNal(payload, offset, 13, 1);
    }
    if (offset !== payload.length) throw new Error("Box avcC memiliki data tambahan yang tidak didukung");
  }

  private skipLengthPrefixedNal(payload: Buffer, offset: number, expectedType: number, minimumLength: number): number {
    if (offset + 2 > payload.length) throw new Error("Parameter H.264 terpotong");
    const length = payload.readUInt16BE(offset);
    if (length < minimumLength || offset + 2 + length > payload.length ||
        (payload[offset + 2] & 0x1f) !== expectedType) {
      throw new Error("Panjang atau tipe parameter H.264 tidak valid");
    }
    return offset + 2 + length;
  }

  private async validateAudioConfiguration(box: Mp4Box): Promise<void> {
    const payload = await this.readPayload(box);
    if (payload.length < 4 || payload[0] !== 0) throw new Error("Box esds audio AAC tidak valid");
    const state = { objectTypeCount: 0, hasAudioSpecificConfig: false };
    this.parseDescriptors(payload, 4, payload.length, 0, false, state);
    if (state.objectTypeCount !== 1 || !state.hasAudioSpecificConfig) {
      throw new Error("Box esds tidak membuktikan konfigurasi AAC yang valid");
    }
  }

  private parseDescriptors(
    payload: Buffer,
    start: number,
    end: number,
    depth: number,
    inDecoderConfig: boolean,
    state: { objectTypeCount: number; hasAudioSpecificConfig: boolean },
  ): void {
    if (depth > 8) throw new Error("Descriptor esds terlalu dalam");
    let offset = start;
    while (offset < end) {
      if (offset + 2 > end) throw new Error("Descriptor esds terpotong");
      const tag = payload[offset++];
      let length = 0;
      let terminated = false;
      for (let index = 0; index < 4; index++) {
        if (offset >= end) throw new Error("Panjang descriptor esds terpotong");
        const byte = payload[offset++];
        length = (length << 7) | (byte & 0x7f);
        if ((byte & 0x80) === 0) {
          terminated = true;
          break;
        }
      }
      if (!terminated || length > end - offset) throw new Error("Panjang descriptor esds tidak valid");
      const descriptorEnd = offset + length;

      if (tag === 0x03) {
        if (length < 3) throw new Error("ES_Descriptor terpotong");
        const flags = payload[offset + 2];
        let nestedStart = offset + 3;
        if (flags & 0x80) nestedStart += 2;
        if (flags & 0x40) {
          if (nestedStart >= descriptorEnd) throw new Error("ES_Descriptor URL terpotong");
          nestedStart += 1 + payload[nestedStart];
        }
        if (flags & 0x20) nestedStart += 2;
        if (nestedStart > descriptorEnd) throw new Error("ES_Descriptor memiliki field opsional terpotong");
        this.parseDescriptors(payload, nestedStart, descriptorEnd, depth + 1, false, state);
      } else if (tag === 0x04) {
        if (length < 13) throw new Error("DecoderConfigDescriptor terpotong");
        state.objectTypeCount++;
        if (payload[offset] !== 0x40) throw new Error("Audio harus AAC MPEG-4 (object type 0x40)");
        this.parseDescriptors(payload, offset + 13, descriptorEnd, depth + 1, true, state);
      } else if (tag === 0x05) {
        if (!inDecoderConfig || length === 0 || state.hasAudioSpecificConfig) {
          throw new Error("AudioSpecificConfig AAC hilang atau tidak valid");
        }
        state.hasAudioSpecificConfig = true;
      } else if (tag === 0x06 && length === 0) {
        throw new Error("SLConfigDescriptor kosong");
      }
      offset = descriptorEnd;
    }
    if (offset !== end) throw new Error("Descriptor esds memiliki sisa byte");
  }

  private validateDimensions(track: TrackHeader, sample: SampleDescription): void {
    this.validateDimensionValues(sample.width, sample.height);
    const hasDisplayDimensions = track.displayWidth > 0 || track.displayHeight > 0;
    if (!hasDisplayDimensions) return;
    if (track.displayWidth <= 0 || track.displayHeight <= 0 ||
        track.displayWidth > MAX_DIMENSION || track.displayHeight > MAX_DIMENSION) {
      throw new Error("Dimensi tampilan track video tidak valid");
    }
    const directMatch = Math.abs(track.displayWidth - sample.width) <= 1 &&
      Math.abs(track.displayHeight - sample.height) <= 1;
    const rotatedMatch = track.rotated90 &&
      Math.abs(track.displayWidth - sample.height) <= 1 &&
      Math.abs(track.displayHeight - sample.width) <= 1;
    if (!directMatch && !rotatedMatch) {
      throw new Error("Dimensi tkhd bertentangan dengan sample entry avc1");
    }
  }

  private validateDimensionValues(width: number, height: number): void {
    if (!Number.isInteger(width) || !Number.isInteger(height) ||
        width <= 0 || height <= 0 || width > MAX_DIMENSION || height > MAX_DIMENSION) {
      throw new Error("Dimensi video harus positif dan maksimum 16384 piksel");
    }
  }

  private durationSeconds(ticks: bigint, timescale: number, boxName: string): number {
    if (!Number.isInteger(timescale) || timescale <= 0 || ticks <= 0n) {
      throw new Error(`Timescale dan durasi ${boxName} harus positif`);
    }
    const scale = BigInt(timescale);
    if (ticks > BigInt(MAX_DURATION_SECONDS) * scale) {
      throw new Error(`Durasi ${boxName} melebihi 7 hari`);
    }
    const seconds = Number(ticks) / timescale;
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_DURATION_SECONDS) {
      throw new Error(`Durasi ${boxName} tidak valid`);
    }
    return Math.ceil(seconds);
  }
}

export async function parseMp4(filePath: string, maximumFileSize: number): Promise<VideoMetadata> {
  let file: FileHandle;
  try {
    file = await fs.promises.open(filePath, "r");
  } catch {
    throw new Error("File MP4 tidak dapat dibaca");
  }
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size < 16 || stat.size > maximumFileSize) {
      throw new Error("Ukuran file MP4 tidak valid");
    }
    return await new Mp4Parser(file, stat.size).parse();
  } finally {
    await file.close();
  }
}
