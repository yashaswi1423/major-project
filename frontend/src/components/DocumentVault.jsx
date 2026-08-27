import { useState, useEffect, useRef } from 'react'
import { Upload, FileText, Shield, CreditCard, GraduationCap, Home, CheckCircle, Clock, Plus, Eye, Trash2 } from 'lucide-react'

const iconMap = { pdf: FileText, jpg: Shield, jpeg: Shield, png: CreditCard }

function getIcon(filename) {
  const ext = filename?.split('.').pop()?.toLowerCase()
  return iconMap[ext] || FileText
}

const colorList = ['text-blue-400', 'text-purple-400', 'text-amber-400', 'text-emerald-400', 'text-cyan-400', 'text-rose-400']
const bgList    = ['bg-blue-500/10', 'bg-purple-500/10', 'bg-amber-500/10', 'bg-emerald-500/10', 'bg-cyan-500/10', 'bg-rose-500/10']

export default function DocumentVault() {
  const [docs, setDocs]       = useState([])
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError]     = useState('')
  const fileRef               = useRef()

  const fetchDocs = () => {
    fetch('/api/documents?user_id=default_user')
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
    form.append('user_id', 'default_user')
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
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">Document Vault</h1>
          <p className="text-sm text-slate-500 mt-0.5">Securely store and manage your documents</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 glass px-3 py-2 rounded-xl">
          <Shield size={13} className="text-emerald-400" />
          End-to-end encrypted
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Documents', value: docs.length, color: 'text-blue-400' },
          { label: 'Verified',        value: verified,    color: 'text-emerald-400' },
          { label: 'Pending Review',  value: pending,     color: 'text-amber-400' },
        ].map(s => (
          <div key={s.label} className="glass rounded-2xl p-4 card-hover">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-slate-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Upload Zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer
          ${dragging ? 'border-blue-400/60 bg-blue-500/5 glow-blue' : 'border-white/10 hover:border-blue-400/30 hover:bg-white/2'}`}
      >
        <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleFileInput} />
        <div className="w-12 h-12 btn-primary rounded-2xl flex items-center justify-center mx-auto mb-3">
          <Upload size={20} className="text-white" />
        </div>
        <p className="text-white font-medium text-sm">
          {uploading ? 'Uploading...' : 'Drop files here or click to upload'}
        </p>
        <p className="text-slate-500 text-xs mt-1">Supports PDF, JPG, PNG · Max 10MB per file</p>
        {!uploading && (
          <button className="mt-4 btn-primary text-white text-xs px-5 py-2 rounded-xl font-medium cursor-pointer"
            onClick={e => { e.stopPropagation(); fileRef.current?.click() }}>
            <Plus size={13} className="inline mr-1.5" />Upload Document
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
        <h3 className="text-sm font-medium text-slate-400 mb-3">
          {docs.length > 0 ? 'Your Documents' : 'No documents yet'}
        </h3>
        {docs.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <FileText size={32} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">Upload your first document to get started</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {docs.map((doc, idx) => {
              const Icon  = getIcon(doc.name)
              const color = colorList[idx % colorList.length]
              const bg    = bgList[idx % bgList.length]
              const sizeKB = doc.size ? `${Math.round(doc.size / 1024)} KB` : '—'
              const date  = doc.timestamp ? doc.timestamp.split(' ')[0] : '—'
              return (
                <div key={doc.id} className="glass rounded-2xl p-4 card-hover group">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center`}>
                      <Icon size={18} className={color} />
                    </div>
                    <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium
                      ${doc.status === 'verified' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
                      {doc.status === 'verified' ? <CheckCircle size={10} /> : <Clock size={10} />}
                      {doc.status === 'verified' ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                  <p className="text-white text-sm font-medium truncate">{doc.name}</p>
                  <p className="text-slate-500 text-xs mt-0.5">{sizeKB} · {date}</p>
                  <div className="mt-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                    <button className="flex-1 text-xs text-slate-500 hover:text-blue-400 flex items-center justify-center gap-1.5 py-1.5 rounded-lg hover:bg-blue-500/5 transition-all cursor-pointer">
                      <Eye size={12} /> View
                    </button>
                    <button onClick={() => deleteDoc(doc.id)}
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
