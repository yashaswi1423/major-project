// Renders AI / canned response text with light markdown support:
// headings (#, ##), numbered and bulleted lists, and **bold** spans.

function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>
      : part
  )
}

export default function MessageText({ text = '' }) {
  return (
    <div className="space-y-1">
      {text.split('\n').map((raw, i) => {
        const line = raw.trimEnd()
        const heading = line.match(/^(#{1,3})\s+(.*)$/)
        if (heading) {
          const cls = heading[1].length === 1 ? 'font-bold text-white mt-1' : 'font-semibold text-white text-sm mt-1'
          return <p key={i} className={cls}><Inline text={heading[2]} /></p>
        }
        const numbered = line.match(/^\s*(\d+)\.\s+(.*)$/)
        if (numbered) return (
          <div key={i} className="flex items-start gap-2">
            <span className="min-w-4 h-4 px-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5 font-semibold">
              {numbered[1]}
            </span>
            <span><Inline text={numbered[2]} /></span>
          </div>
        )
        const bullet = line.match(/^\s*(?:[-*•])\s+(.*)$/)
        if (bullet) return (
          <div key={i} className="flex items-start gap-2">
            <span className="w-1 h-1 rounded-full bg-blue-400 flex-shrink-0 mt-2" />
            <span><Inline text={bullet[1]} /></span>
          </div>
        )
        if (line.trim() === '') return <div key={i} className="h-1" />
        return <p key={i}><Inline text={line} /></p>
      })}
    </div>
  )
}
