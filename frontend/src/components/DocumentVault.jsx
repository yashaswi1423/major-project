import { useState, useEffect, useRef } from 'react'
import { Upload, FileText, CheckCircle, Clock, Plus, Eye, Trash2, X, Download, Lock, Key } from 'lucide-react'
import { apiFetch, apiJson } from '../api'

// Documents uploaded by older versions kept their password hash in this browser only
const legacyPwKey = (uid, docId) => `civicai_doc_pw_${uid}_id_${docId}`

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

const DOC_ACCENT = { color: 'text-blue-400', bg: 'bg-blue-500/10' }

function DocPreviewModal({ doc, onClose }) {
  if (!doc) return null
  const ext        = doc.name?.split('.').pop()?.toLowerCase()
  const isPdf      = ext === 'pdf'
  const isImage    = ['jpg', 'jpeg', 'png'].includes(ext)
  // short-lived signed link from /unlock — works in <iframe>/<img> without headers
  const previewUrl  = `/api/documents/${encodeURIComponent(doc.id)}/view?vt=${encodeURIComponent(doc.viewToken)}`
  const downloadUrl = `${previewUrl}&download=1`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col border border-white/10 rounded-lg shadow-2xl fade-in-scale overflow-hidden bg-[#0D1117]"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <FileText size={15} className="text-slate-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-white text-sm font-medium truncate">{doc.name}</p>
              <p className="text-slate-500 text-xs">{doc.status === 'verified' ? 'Verified' : 'Pending admin review'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a href={downloadUrl} download={doc.name}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white border border-white/8 px-3 py-1.5 rounded cursor-pointer transition-colors">
              <Download size={12} /> Download
            </a>
            <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer ml-1"><X size={17} /></button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-[#080C10] min-h-[400px]">
          {isPdf && <iframe src={previewUrl} title={doc.name} className="w-full h-full min-h-[500px]" style={{ border: 'none' }} />}
          {isImage && (
            <div className="flex items-center justify-center p-6 h-full min-h-[400px]">
              <img src={previewUrl} alt={doc.name} className="max-w-full max-h-[500px] object-contain rounded shadow-lg" />
            </div>
          )}
          {!isPdf && !isImage && (
            <div className="flex flex-col items-center justify-center h-full min-h-[300px] text-slate-500 gap-3">
              <FileText size={36} className="text-slate-600" />
              <p className="text-sm">Preview not available for this file type.</p>
              <a href={downloadUrl} download={doc.name}
                className="btn-primary text-white text-xs px-4 py-2 rounded flex items-center gap-2 cursor-pointer">
                <Download size={13} /> Download File
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Modal: Set password before upload
function SetPasswordModal({ file, onConfirm, onCancel }) {
  const [pw,  setPw]  = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [show, setShow] = useState(false)

  const handleConfirm = () => {
    if (!pw || pw.length < 4) { setErr('Password must be at least 4 characters.'); return }
    if (pw !== pw2) { setErr('Passwords do not match.'); return }
    onConfirm(pw)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md border-2 border-blue-500/40 rounded-2xl shadow-2xl bg-[#0D1117] p-7 fade-in-scale"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center flex-shrink-0">
            <Lock size={22} className="text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-white text-lg font-bold">Set Document Password</h3>
            <p className="text-slate-400 text-sm mt-0.5 truncate">{file?.name}</p>
          </div>
          <button onClick={onCancel} className="text-slate-500 hover:text-white cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="bg-blue-500/8 border border-blue-500/20 rounded-xl px-4 py-3 mb-5">
          <p className="text-blue-300 text-sm">
            🔒 This password will be required every time you open this document.
            Keep it safe — it cannot be recovered if forgotten.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm text-white font-medium mb-2 block">Create Password</label>
            <div className="relative">
              <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type={show ? 'text' : 'password'}
                value={pw}
                onChange={e => setPw(e.target.value)}
                placeholder="Enter a password (min 4 characters)"
                autoFocus
                className="w-full bg-white/5 border border-white/15 rounded-xl pl-10 pr-16 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60 focus:bg-blue-500/5 transition-all"
              />
              <button type="button" onClick={() => setShow(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer text-xs font-medium px-1">
                {show ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div>
            <label className="text-sm text-white font-medium mb-2 block">Confirm Password</label>
            <div className="relative">
              <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="password"
                value={pw2}
                onChange={e => setPw2(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleConfirm()}
                placeholder="Repeat the password"
                className="w-full bg-white/5 border border-white/15 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60 focus:bg-blue-500/5 transition-all"
              />
            </div>
          </div>

          {err && (
            <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-3">
              ⚠️ {err}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={handleConfirm}
              className="flex-1 btn-primary text-white py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer">
              <Lock size={15} /> Set Password & Upload
            </button>
            <button onClick={onCancel}
              className="px-5 py-3 rounded-xl text-sm text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors cursor-pointer">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Modal: Enter password to open document
function OpenPasswordModal({ doc, onUnlock, onCancel }) {
  const [pw,  setPw]  = useState('')
  const [err, setErr] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleVerify = async () => {
    if (!pw || busy) return
    setBusy(true)
    try {
      // older uploads: password hash only exists in this browser
      if (!doc.has_password) {
        const stored = localStorage.getItem(legacyPwKey(doc._uid, doc.id))
        if (stored && (await sha256Hex(pw)) !== stored) { setErr('Incorrect password. Try again.'); return }
      }
      const err = await onUnlock(doc, pw)
      if (err) setErr(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md border-2 border-amber-500/40 rounded-2xl shadow-2xl bg-[#0D1117] p-7 fade-in-scale"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
            <Key size={22} className="text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-white text-lg font-bold">Password Protected Document</h3>
            <p className="text-slate-400 text-sm mt-0.5 truncate">{doc?.name}</p>
          </div>
          <button onClick={onCancel} className="text-slate-500 hover:text-white cursor-pointer"><X size={18} /></button>
        </div>
        <p className="text-slate-400 text-sm mb-5">Enter the password you set when uploading this document.</p>
        <div className="space-y-4">
          <div>
            <label className="text-sm text-white font-medium mb-2 block">Document Password</label>
            <div className="relative">
              <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input type={show ? 'text' : 'password'} value={pw} autoFocus
                onChange={e => { setPw(e.target.value); setErr('') }}
                onKeyDown={e => e.key === 'Enter' && handleVerify()}
                placeholder="Enter document password"
                className="w-full bg-white/5 border border-white/15 rounded-xl pl-10 pr-16 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50 focus:bg-amber-500/5 transition-all" />
              <button type="button" onClick={() => setShow(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer text-xs font-medium px-1">
                {show ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          {err && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-3">❌ {err}</p>}
          <div className="flex gap-3">
            <button onClick={handleVerify} disabled={busy}
              className="flex-1 btn-primary text-white py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
              <Key size={15} /> {busy ? 'Checking…' : 'Unlock Document'}
            </button>
            <button onClick={onCancel}
              className="px-5 py-3 rounded-xl text-sm text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors cursor-pointer">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function DocumentVault({ user }) {
  const [docs,        setDocs]        = useState([])
  const [dragging,    setDragging]    = useState(false)
  const [uploading,   setUploading]   = useState(false)
  const [error,       setError]       = useState('')
  const [previewDoc,  setPreviewDoc]  = useState(null)
  const [pwModal,     setPwModal]     = useState(null)   // set password before upload
  const [openPwModal, setOpenPwModal] = useState(null)   // enter password to view
  const fileRef = useRef()

  const uid = user?.user_id || 'default_user'
  const MAX_FILE_SIZE = 10 * 1024 * 1024

  const fetchDocs = () => apiFetch('/api/documents')
    .then(r => r.json())
    .then(data => setDocs(Array.isArray(data) ? data : []))
    .catch(() => setError('Could not load documents. Is the backend running?'))

  useEffect(() => { fetchDocs() }, [uid])

  const handleFileSelect = (file) => {
    if (!file) return
    setError('')
    if (file.size > MAX_FILE_SIZE) { setError('File too large. Max 10 MB.'); return }
    setPwModal({ file })
  }

  const handleUploadWithPassword = async (password) => {
    const file = pwModal.file
    setPwModal(null)
    setUploading(true)
    // the password is hashed and checked on the server
    const form = new FormData()
    form.append('file', file)
    form.append('doc_password', password)
    try {
      const res     = await apiFetch('/api/documents/upload', { method: 'POST', body: form })
      const resData = await res.json()
      if (resData.error) { setError(resData.error) }
      else { fetchDocs() }
    } catch { setError('Upload failed. Make sure the backend is running.') }
    setUploading(false)
    if (fileRef.current) fileRef.current.value = ''   // allow re-selecting the same file
  }

  // Ask the server for a short-lived view link (checks the password if the document has one)
  const unlockDoc = async (doc, password = '') => {
    try {
      const res  = await apiJson(`/api/documents/${encodeURIComponent(doc.id)}/unlock`, 'POST', { password })
      const data = await res.json()
      if (!res.ok || !data.view_token) return data.error || 'Could not open the document.'
      setOpenPwModal(null)
      setPreviewDoc({ ...doc, viewToken: data.view_token })
      return null
    } catch {
      return 'Could not connect to the server.'
    }
  }

  const isProtected = (doc) => doc.has_password || !!localStorage.getItem(legacyPwKey(uid, doc.id))

  const handleViewDoc = async (doc) => {
    setError('')
    if (isProtected(doc)) {
      setOpenPwModal({ ...doc, _uid: uid })
    } else {
      const err = await unlockDoc(doc)
      if (err) setError(err)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFileSelect(file)
  }

  const deleteDoc = async (doc) => {
    if (!window.confirm(`Delete "${doc.name}"? This cannot be undone.`)) return
    try {
      const res = await apiFetch(`/api/documents/${encodeURIComponent(doc.id)}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      localStorage.removeItem(legacyPwKey(uid, doc.id))
      fetchDocs()
    } catch {
      setError('Could not delete the document. Try again.')
    }
  }

  const verified = docs.filter(d => d.status === 'verified').length
  const pending  = docs.filter(d => d.status === 'pending').length

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {previewDoc  && <DocPreviewModal doc={previewDoc}  onClose={() => setPreviewDoc(null)} />}
      {pwModal     && <SetPasswordModal file={pwModal.file} onConfirm={handleUploadWithPassword} onCancel={() => setPwModal(null)} />}
      {openPwModal && <OpenPasswordModal doc={openPwModal} onUnlock={unlockDoc} onCancel={() => setOpenPwModal(null)} />}

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-white">Document Vault</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Store documents once. Each document is password-protected and the AI references them for eligibility answers.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-white/5 border border-white/8 px-3 py-1.5 rounded flex-shrink-0">
          <Lock size={11} className="text-emerald-400" />
          <span>Password Protected</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total',    value: docs.length, color: 'text-white' },
          { label: 'Verified', value: verified,    color: 'text-emerald-400' },
          { label: 'Pending',  value: pending,     color: 'text-amber-400' },
        ].map(s => (
          <div key={s.label} className="border border-white/8 rounded-lg p-3 sm:p-4 text-center bg-white/[0.02]">
            <p className={`text-xl sm:text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] sm:text-xs text-slate-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Upload zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-6 sm:p-8 text-center transition-colors cursor-pointer
          ${dragging ? 'border-blue-500/60 bg-blue-500/5' : 'border-white/10 hover:border-blue-500/30 hover:bg-white/[0.01]'}`}
      >
        <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
          onChange={e => { if (e.target.files[0]) handleFileSelect(e.target.files[0]) }} />
        <div className="w-9 h-9 btn-primary rounded flex items-center justify-center mx-auto mb-3">
          <Upload size={16} className="text-white" />
        </div>
        <p className="text-white font-medium text-sm">
          {uploading ? 'Uploading…' : 'Drop a file here or click to upload'}
        </p>
        <p className="text-slate-500 text-xs mt-1">Supported: PDF, JPG, PNG — max 10 MB</p>
        <p className="text-blue-400 text-xs mt-1 flex items-center justify-center gap-1">
          <Lock size={10} /> You'll set a password to protect each document
        </p>
        {!uploading && (
          <button
            className="mt-4 btn-primary text-white text-xs px-4 py-2 rounded font-medium cursor-pointer inline-flex items-center gap-1.5"
            onClick={e => { e.stopPropagation(); fileRef.current?.click() }}>
            <Plus size={12} /> Choose File
          </button>
        )}
        {uploading && (
          <div className="mt-4 flex justify-center">
            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded px-4 py-3 text-red-400 text-xs">{error}</div>
      )}

      {/* Document list */}
      <div>
        <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
          {docs.length > 0 ? `Uploaded documents (${docs.length})` : 'No documents uploaded yet'}
        </h3>
        {docs.length === 0 ? (
          <div className="border border-white/8 rounded-lg p-8 text-center bg-white/[0.02]">
            <FileText size={28} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">Upload Aadhaar, income certificate, or bank passbook</p>
            <p className="text-slate-600 text-xs mt-1">Each document will be password-protected</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {docs.map((doc) => {
              const sizeKB = doc.size ? `${Math.round(doc.size / 1024)} KB` : '—'
              const date   = doc.timestamp ? doc.timestamp.split(' ')[0] : '—'
              const hasPassword = isProtected(doc)
              return (
                <div key={doc.id} className="border border-white/8 rounded-lg p-4 card-hover group bg-white/[0.02]">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-8 h-8 ${DOC_ACCENT.bg} rounded flex items-center justify-center flex-shrink-0`}>
                      <FileText size={14} className={DOC_ACCENT.color} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {hasPassword && (
                        <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          <Lock size={8} /> Protected
                        </span>
                      )}
                      <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded font-medium
                        ${doc.status === 'verified'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                        {doc.status === 'verified' ? <CheckCircle size={9} /> : <Clock size={9} />}
                        {doc.status === 'verified' ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                  </div>
                  <p className="text-white text-sm font-medium truncate">{doc.name}</p>
                  <p className="text-slate-500 text-xs mt-0.5">{sizeKB} · {date}</p>
                  <div className="mt-3 flex gap-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button onClick={() => handleViewDoc(doc)}
                      className="flex-1 text-xs text-slate-500 hover:text-blue-400 flex items-center justify-center gap-1 py-1.5 rounded hover:bg-blue-500/5 transition-colors cursor-pointer">
                      {hasPassword ? <Lock size={11} /> : <Eye size={11} />}
                      {hasPassword ? 'Unlock & View' : 'View'}
                    </button>
                    <button onClick={() => deleteDoc(doc)}
                      className="flex-1 text-xs text-slate-500 hover:text-red-400 flex items-center justify-center gap-1 py-1.5 rounded hover:bg-red-500/5 transition-colors cursor-pointer">
                      <Trash2 size={11} /> Delete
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
