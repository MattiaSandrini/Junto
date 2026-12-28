/**
 * Minimal EXIF writer: injects an APP1 (Exif) segment right after the JPEG SOI
 * so that exported snapshots carry a description / credit to the project.
 * Only the tags we need are written; everything is ASCII, little-endian TIFF.
 */

export interface JpegMeta {
  description: string
  software: string
  artist: string
  copyright: string
}

const TAG_DESCRIPTION = 0x010e
const TAG_SOFTWARE = 0x0131
const TAG_ARTIST = 0x013b
const TAG_COPYRIGHT = 0x8298
const TYPE_ASCII = 2

function asciiBytes(text: string): Uint8Array {
  const clean = text.replace(/[^\x20-\x7e]/g, '?')
  const out = new Uint8Array(clean.length + 1)
  for (let i = 0; i < clean.length; i += 1) out[i] = clean.charCodeAt(i)
  out[clean.length] = 0
  return out
}

function buildExif(meta: JpegMeta): Uint8Array {
  const entries: [number, string][] = [
    [TAG_DESCRIPTION, meta.description],
    [TAG_SOFTWARE, meta.software],
    [TAG_ARTIST, meta.artist],
    [TAG_COPYRIGHT, meta.copyright],
  ]
  const strings = entries.map(([, text]) => asciiBytes(text))

  // TIFF header (8) + IFD0 (2 + 12*n + 4) + string area.
  const ifdSize = 2 + 12 * entries.length + 4
  let dataSize = 0
  for (const s of strings) dataSize += s.length + (s.length % 2)

  const tiff = new Uint8Array(8 + ifdSize + dataSize)
  const view = new DataView(tiff.buffer)
  tiff[0] = 0x49 // 'II'
  tiff[1] = 0x49
  view.setUint16(2, 42, true)
  view.setUint32(4, 8, true)

  view.setUint16(8, entries.length, true)
  let entry = 10
  let dataOffset = 8 + ifdSize
  for (let i = 0; i < entries.length; i += 1) {
    const [tag] = entries[i]
    const s = strings[i]
    view.setUint16(entry, tag, true)
    view.setUint16(entry + 2, TYPE_ASCII, true)
    view.setUint32(entry + 4, s.length, true)
    view.setUint32(entry + 8, dataOffset, true)
    tiff.set(s, dataOffset)
    dataOffset += s.length + (s.length % 2)
    entry += 12
  }
  view.setUint32(entry, 0, true) // no IFD1
  return tiff
}

function base64ToBytes(base64: string): Uint8Array {
  const bin = atob(base64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(bin)
}

/** Returns the same JPEG data URL with an EXIF APP1 segment carrying the metadata. */
export function addJpegMetadata(dataUrl: string, meta: JpegMeta): string {
  const match = /^data:image\/jpeg;base64,(.*)$/.exec(dataUrl)
  if (!match) return dataUrl
  const jpeg = base64ToBytes(match[1])
  if (jpeg.length < 2 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return dataUrl

  const tiff = buildExif(meta)
  const payload = new Uint8Array(6 + tiff.length) // "Exif\0\0" + TIFF
  payload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0)
  payload.set(tiff, 6)

  const segment = new Uint8Array(4 + payload.length) // FF E1 LEN payload
  segment[0] = 0xff
  segment[1] = 0xe1
  segment[2] = (payload.length + 2) >> 8
  segment[3] = (payload.length + 2) & 0xff
  segment.set(payload, 4)

  const out = new Uint8Array(jpeg.length + segment.length)
  out.set(jpeg.subarray(0, 2), 0)
  out.set(segment, 2)
  out.set(jpeg.subarray(2), 2 + segment.length)
  return `data:image/jpeg;base64,${bytesToBase64(out)}`
}
