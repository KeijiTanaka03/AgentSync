import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MarkdownText } from '../src/renderer/src/components/MarkdownText'

const html = (text: string) => renderToStaticMarkup(<MarkdownText text={text} />)

describe('MarkdownText', () => {
  it('makes text bold next to Japanese punctuation', () => {
    expect(html('築地の**「大江戸 寿司 朝食」**のような市場')).toContain('<strong>「大江戸 寿司 朝食」</strong>')
  })

  it('renders tables and code from GFM', () => {
    expect(html('| a | b |\n|---|---|\n| 1 | 2 |')).toContain('<table>')
    expect(html('```ts\nconst a = 1\n```')).toContain('<code class="language-ts">')
  })

  it('puts the language and a copy button above a code block', () => {
    const out = html('```ts\nconst a = 1\n```')
    expect(out).toContain('<span class="code-block-language">ts</span>')
    expect(out).toContain('aria-label="コピー"')
    expect(html('```\nplain\n```')).toContain('<span class="code-block-language"></span>')
  })

  it('keeps single line breaks, as a chat shows them', () => {
    expect(html('1 行目\n2 行目')).toContain('1 行目<br/>\n2 行目')
  })

  it('does not render raw HTML from a reply', () => {
    const out = html('<img src=x onerror="alert(1)"> と <script>alert(1)</script>')
    expect(out).not.toContain('<img')
    expect(out).not.toContain('<script')
  })

  it('opens links outside the app', () => {
    expect(html('[公式](https://example.com)')).toContain('target="_blank" rel="noreferrer"')
  })
  it('preserves absolute file links embedded behind a label', () => {
    expect(html('[設計書](</work/My Project/README.md:12>)')).toContain('href="/work/My%20Project/README.md:12"')
    expect(html('[設計書](file:///work/README.md)')).toContain('href="file:///work/README.md"')
    expect(html('[設計書](C:/work/README.md:12)')).toContain('href="C:/work/README.md:12"')
    expect(html('[設計書](C:\\work\\README.md:12)')).toContain('href="C:%5Cwork%5CREADME.md:12"')
  })

})
