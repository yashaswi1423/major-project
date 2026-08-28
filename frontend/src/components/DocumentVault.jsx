import { useState, useEffect, useRef } from 'react'
import { Upload, FileText, Shield, CreditCard, GraduationCap, CheckCircle, Clock, Plus, Eye, Trash2, X, Download, ZoomIn } from 'lucide-react'

const iconMap = { pdf: FileText, jpg: Shield, jpeg: Shield, png: CreditCard }

function getIcon(filename) {
  const ext = filename?.split('.').pop()?.toLowerCase()
  return iconMap[ext] || FileText
}

const colorList = ['text-blue-400', 'text-purple-400', 'text-amber-400', 'text-emerald-400', 'text-cyan-400', 'text-rose-400']
const bgList    = ['bg-blue-500/10', 'bg-purple-500/10', 'bg-amber-500/10', 'bg-emerald-500/10', 'bg-cyan-500/10', 'bg-rose-500/10']

// ── Document Preview Modal ─────────────────────────────────────────────────
function DocPreviewModal({ doc, onClose }) {
  if (!doc) return null
  const ext      = doc.name?.split('.').pop()?.toLowerCase()
  const isPdf    = ext === 'pdf'
  const isImage  = ['jpg','jpeg','png'].includes(ext)
  const previewUrl = `/api/documents/${doc.id}/view`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col glass rounded-2xl border border-white/10 shadow-2xl fade-in-up overflow-hidden"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center flex-shrink-0">
              <FileText size={15} className="text-blue-400" />
            </div>
            <div className="min-w-0">
              <p className="text-white text-sm font-medium truncate">{doc.name}</p>
              <p className="text-slate-500 text-xs">{doc.status === 'verified' ? '✓ Verified' : '⏳ Pending review'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a href={previewUrl} download={doc.name}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-blue-300 glass px-3 py-1.5 rounded-lg cursor-pointer transition-all">
              <Download size={12} /> Download
            </a>
            <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer ml-1">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Preview */}
        <div className="flex-1 overflow-auto bg-[#080C10] min-h-[400px]">
          {isPdf && (
            <iframe
              src={previewUrl}
              title={doc.name}
              className="w-full h-full min-h-[500px]"
              style={{ border: 'none' }}
            />
          )}
          {isImage && (
            <div className="flex items-center justify-center p-6 h-full min-h-[400px]">
              <img
                src={previewUrl}
                alt={doc.name}
                className="max-w-full max-h-[500px] object-contain rounded-xl shadow-lg"
              />
            </div>
          )}
          {!isPdf && !isImage && (
            <div className="flex flex-col items-center justify-center h-full min-h-[300px] text-slate-500 gap-3">
              <FileText size={40} className="text-slate-600" />
              <p className="text-sm">Preview not available for this file type.</p>
              <a href={previewUrl} download={doc.name}
                className="btn-primary text-white text-xs px-4 py-2 rounded-xl flex items-center gap-2 cursor-pointer">
                <Download size={13} /> Download File
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function DocumentVault({ user }) {
  const [docs, setDocs]         = useState([])
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError]       = useState('')
  const [previewDoc, setPreviewDoc] = useState(null)
  const fileRef                 = useRef()

  const uid = user?.user_id || 'default_user'

  const fetchDocs = () => {
    fetch(`/api/documents?user_id=${uid}`)
      .then(r => r.json())
      .then(data => Array.isArray(data) ? setDocs(data) : setDocs([]))
      .catch(() => setDocs([]))
  }

  useEffect(() => { fetchDocs() }, [])

  const uploadFile = async (file) => {
    setError('')
    setUploading(true)
    const form = new FormData()
    form.append('file', file)
    form.append('user_id', uid)
    try {
      const res  = await fetch('/api/documents/upload', { method: 'POST', body: form })
      const data = await res.json()
      if (data.error) { setError(data.error) }
      else { fetchDocs() }
    } catch {
      setError('Upload failed. Make sure the backend is running.')
    }
    setUploading(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) uploadFile(file)
  }

  const handleFileInput = (e) => {
    const file = e.target.files[0]
    if (file) uploadFile(file)
  }

  const deleteDoc = async (id) => {
    await fetch(`/api/documents/${id}`, { method: 'DELETE' })
    fetchDocs()
  }

  const verified = docs.filter(d => d.status === 'verified').length
  const pending  = docs.filter(d => d.status === 'pending').length

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {previewDoc && <DocPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-white">Document Vault</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Securely store and manage your documents</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-white/5 border border-white/8 px-3 py-1.5 rounded-xl flex-shrink-0">
          <Shield size={12} className="text-emerald-400" />
          <span className="hidden sm:inline">End-to-end encrypted</span>
          <span className="sm:hidden">Encrypted</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total',    value: docs.length, color: 'text-blue-400' },
          { label: 'Verified', value: verified,    color: 'text-emerald-400' },
          { label: 'Pending',  value: pending,     color: 'text-amber-400' },
        ].map(s => (
          <div key={s.label} className="glass rounded-2xl p-3 sm:p-4 card-hover text-center">
            <p className={`text-xl sm:text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] sm:text-xs text-slate-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Upload Zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all cursor-pointer
          ${dragging ? 'border-blue-400/60 bg-blue-500/5 glow-blue' : 'border-white/10 hover:border-blue-400/30 hover:bg-white/2'}`}
      >
        <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleFileInput} />
        <div className="w-11 h-11 btn-primary rounded-2xl flex items-center justify-center mx-auto mb-3">
          <Upload size={18} className="text-white" />
        </div>
        <p className="text-white font-medium text-sm">
          {uploading ? 'Uploading…' : 'Drop files here or tap to upload'}
        </p>
        <p className="text-slate-500 text-xs mt-1">PDF, JPG, PNG · Max 10 MB</p>
        {!uploading && (
          <button
            className="mt-4 btn-primary text-white text-xs px-5 py-2 rounded-xl font-medium cursor-pointer inline-flex items-center gap-1.5"
            onClick={e => { e.stopPropagation(); fileRef.current?.click() }}>
            <Plus size={13} /> Upload Document
          </button>
        )}
        {uploading && (
          <div className="mt-4 flex justify-center">
            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-xs">
          {error}
        </div>
      )}

      {/* Document Grid */}
      <div>
        <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
          {docs.length > 0 ? `Your Documents (${docs.length})` : 'No documents yet'}
        </h3>
        {docs.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <FileText size={32} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">Upload your first document to get started</p>
            <p className="text-slate-600 text-xs mt-1">Documents help CivicAI personalise scheme recommendations</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {docs.map((doc, idx) => {
              const Icon   = getIcon(doc.name)
              const color  = colorList[idx % colorList.length]
              const bg     = bgList[idx % bgList.length]
              const sizeKB = doc.size ? `${Math.round(doc.size / 1024)} KB` : '—'
              const date   = doc.timestamp ? doc.timestamp.split(' ')[0] : '—'
              return (
                <div key={doc.id} className="glass rounded-2xl p-4 card-hover group">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                      <Icon size={17} className={color} />
                    </div>
                    <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium
                      ${doc.status === 'verified' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
                      {doc.status === 'verified' ? <CheckCircle size={10} /> : <Clock size={10} />}
                      {doc.status === 'verified' ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                  <p className="text-white text-sm font-medium truncate">{doc.name}</p>
                  <p className="text-slate-500 text-xs mt-0.5">{sizeKB} · {date}</p>
                  {/* Actions — always visible on mobile, hover on desktop */}
                  <div className="mt-3 flex gap-2 sm:opacity-0 sm:group-hover:opacity-100 transition-all">
                    <button
                      onClick={() => setPreviewDoc(doc)}
                      className="flex-1 text-xs text-slate-500 hover:text-blue-400 flex items-center justify-center gap-1.5 py-1.5 rounded-lg hover:bg-blue-500/5 transition-all cursor-pointer">
                      <Eye size={12} /> View
                    </button>
                    <button
                      onClick={() => deleteDoc(doc.id)}
                      className="flex-1 text-xs text-slate-500 hover:text-red-400 flex items-center justify-center gap-1.5 py-1.5 rounded-lg hover:bg-red-500/5 transition-all cursor-pointer">
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
