import { Fragment } from 'react'

// React text nodes escape HTML by default. Raw HTML and executable links are
// deliberately unsupported; model output never reaches dangerouslySetInnerHTML.
function inline(text) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[\d+\])/g).map((part, index) => {
    if (part.startsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>
    if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (/^\[\d+\]$/.test(part)) return <sup key={index}>{part}</sup>
    return <Fragment key={index}>{part}</Fragment>
  })
}

export default function Markdown({ children = '' }) {
  return <div className="markdown">{children.split(/(```[\s\S]*?```)/g).map((part, index) => {
    if (part.startsWith('```')) {
      const code = part.slice(3, -3).replace(/^\w*\n/, '')
      return <pre key={index}><code>{code}</code></pre>
    }
    return <Fragment key={index}>{part.split('\n').map((line, i) => {
      if (!line.trim()) return null
      if (/^#{1,3} /.test(line)) return <h3 key={i}>{inline(line.replace(/^#{1,3} /, ''))}</h3>
      if (/^[-*] /.test(line)) return <p className="list-line" key={i}>• {inline(line.slice(2))}</p>
      return <p key={i}>{inline(line)}</p>
    })}</Fragment>
  })}</div>
}
