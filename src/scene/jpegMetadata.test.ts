import { describe, expect, it } from 'vitest'
import { addJpegMetadata } from './jpegMetadata'

function fakeJpegDataUrl(): string {
  // SOI + a tiny fake payload (enough to test the segment injection).
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9])
  return `data:image/jpeg;base64,${btoa(String.fromCharCode(...bytes))}`
}

describe('addJpegMetadata', () => {
  it('injects an EXIF APP1 segment right after SOI and keeps the image bytes', () => {
    const out = addJpegMetadata(fakeJpegDataUrl(), {
      description: 'hello repo',
      software: 'Junto',
      artist: 'Mattia',
      copyright: 'MIT',
    })
    const bin = atob(out.split(',')[1])
    expect(bin.charCodeAt(0)).toBe(0xff)
    expect(bin.charCodeAt(1)).toBe(0xd8)
    expect(bin.charCodeAt(2)).toBe(0xff)
    expect(bin.charCodeAt(3)).toBe(0xe1)
    const len = (bin.charCodeAt(4) << 8) | bin.charCodeAt(5)
    expect(bin.slice(6, 12)).toBe('Exif\0\0')
    expect(bin.slice(bin.length - 8)).toBe(
      String.fromCharCode(0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9),
    )
    const tiff = bin.slice(12, 6 + len)
    expect(tiff.indexOf('hello repo')).toBeGreaterThan(-1)
    expect(tiff.indexOf('Junto')).toBeGreaterThan(-1)
    expect(tiff.indexOf('Mattia')).toBeGreaterThan(-1)
    expect(tiff.indexOf('MIT')).toBeGreaterThan(-1)
  })

  it('leaves non-JPEG data URLs untouched', () => {
    expect(addJpegMetadata('data:image/png;base64,AAAA', {
      description: '',
      software: '',
      artist: '',
      copyright: '',
    })).toBe('data:image/png;base64,AAAA')
  })
})
