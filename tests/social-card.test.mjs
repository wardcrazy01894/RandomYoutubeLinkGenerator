// The link-preview card (X, iMessage, Slack, Discord). X draws no card at all
// for a page without an image, which is how a shared link to this site went
// out bare on 2026-12-23. These checks read the files that get deployed.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
// The GitHub Pages project address (vite.config.ts `base`). A custom domain
// changes this line and the tags together.
const ORIGIN = 'https://wardcrazy01894.github.io/RandomYoutubeLinkGenerator'
// Tags inside an HTML comment are not tags: drop comments before looking.
const html = readFileSync(new URL('index.html', root), 'utf8').replace(
  /<!--[\s\S]*?-->/g,
  '',
)

/**
 * The content of the one <meta> for `key`. Open Graph keys must be spelled
 * `property="og:…"` and X's `name="twitter:…"`: some readers take only that
 * spelling, so the other one does not count.
 */
function meta(key) {
  const attr = key.startsWith('og:') ? 'property' : 'name'
  const tags = [...html.matchAll(/<meta\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((t) => t.includes(` ${attr}="${key}"`))
  expect(tags, `<meta ${attr}="${key}"> appears exactly once`).toHaveLength(1)
  const content = /\scontent="([^"]*)"/.exec(tags[0] ?? '')?.[1]
  if (content === undefined)
    throw new Error(`<meta ${attr}="${key}"> has no content`)
  return content
}

describe('social card', () => {
  it('asks for the large image card', () => {
    expect(meta('twitter:card')).toBe('summary_large_image')
  })

  it('names an image by absolute https URL on the address of the app', () => {
    const want = `${ORIGIN}/og-image.png`
    expect(meta('og:image')).toBe(want)
    expect(meta('twitter:image')).toBe(want)
  })

  it('has a title, a description and alt text', () => {
    for (const key of [
      'og:title',
      'og:description',
      'og:image:alt',
      'twitter:title',
      'twitter:description',
    ]) {
      expect(meta(key).length, key).toBeGreaterThan(10)
    }
  })

  it('ships the image as a 1200×630 PNG under 1 MB', () => {
    const file = new URL('public/og-image.png', root)
    expect(existsSync(file)).toBe(true)
    const png = readFileSync(file)
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG')
    // IHDR: width and height are the two big-endian words after the tag.
    expect(png.readUInt32BE(16)).toBe(1200)
    expect(png.readUInt32BE(20)).toBe(630)
    expect(meta('og:image:width')).toBe('1200')
    expect(meta('og:image:height')).toBe('630')
    expect(png.length).toBeLessThan(1_000_000)
  })

  it('lets crawlers fetch the page and the image', () => {
    // No robots.txt here (a project page cannot serve the host's one): every
    // crawler may fetch everything. If one is ever added, it must not block.
    const file = new URL('public/robots.txt', root)
    const robots = existsSync(file) ? readFileSync(file, 'utf8') : ''
    // No Disallow, for any crawler, may cover the page or the image.
    const blocked = [...robots.matchAll(/^\s*Disallow:\s*(\S+)/gim)]
      .map((m) => m[1] ?? '')
      .filter((path) => path === '/' || '/og-image.png'.startsWith(path))
    expect(blocked).toEqual([])
  })
})
