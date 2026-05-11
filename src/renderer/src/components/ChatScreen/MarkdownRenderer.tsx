import React, { useMemo } from 'react'
import { marked } from 'marked'
import hljs from 'highlight.js'

marked.setOptions({
  breaks: true,
  gfm: true,
})

const renderer = new marked.Renderer()
renderer.code = (code, lang) => {
  const language = lang && hljs.getLanguage(lang) ? lang : 'plaintext'
  const highlighted = hljs.highlight(code, { language }).value
  return `<pre><code class="hljs language-${language}">${highlighted}</code></pre>`
}

interface Props {
  content: string
  streaming?: boolean
}

export function MarkdownRenderer({ content, streaming }: Props): React.ReactElement {
  const html = useMemo(() => {
    if (!content) return ''
    return marked(content, { renderer }) as string
  }, [content])

  return (
    <div
      className={`prose-uap ${streaming ? 'streaming-cursor' : ''}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
