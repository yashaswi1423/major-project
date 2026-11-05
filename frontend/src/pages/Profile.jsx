import { useState } from "react"
import { User, Mail, Phone, MapPin, Calendar, Edit2, Save, X, Shield, Clock } from "lucide-react"

const INDIAN_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh",
  "Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka",
  "Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram",
  "Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu",
  "Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal",
  "Andaman and Nicobar Islands","Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry",
]
const CATEGORIES = ["General","OBC","SC","ST"]

function getInitials(name) {
  if (!name) return "?"
  const parts = name.trim().split(" ").filter(Boolean)
  return parts.length === 1
    ? parts[0][0].toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatDate(dateStr) {
  if (!dateStr) return "—"
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric", month: "long", year: "numeric",
    })
  } catch { return dateStr }
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-white/5 last:border-0">
      <div className="w-7 h-7 rounded bg-white/5 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon size={13} className="text-slate-500" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-slate-500 mb-0.5">{label}</p>
        <p className="text-sm text-slate-200 truncate">{value || "—"}</p>
      </div>
    </div>
  )
}

const inputCls =
  "w-full bg-white/5 border border-white/10 rounded pl-9 pr-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-colors"

export default function Profile({ user, onUserUpdate }) {
  const [editing,      setEditing]      = useState(false)
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState("")
  const [success,      setSuccess]      = useState("")
  const [editName,     setEditName]     = useState(user?.name     || "")
  const [editPhone,    setEditPhone]    = useState(user?.phone    || "")
  const [editState,    setEditState]    = useState(user?.state    || "")
  const [editCategory, setEditCategory] = useState(user?.category || "General")
  const [editDob,      setEditDob]      = useState(user?.dob      || "")

  function startEdit() {
    setEditName(user?.name || "")
    setEditPhone(user?.phone || "")
    setEditState(user?.state || "")
    setEditCategory(user?.category || "General")
    setEditDob(user?.dob || "")
    setError(""); setSuccess(""); setEditing(true)
  }

  async function handleSave() {
    if (!editName.trim()) { setError("Name cannot be empty."); return }
    setSaving(true); setError("")
    try {
      const res  = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user.user_id, name: editName.trim(),
          phone: editPhone.trim(), state: editState,
          category: editCategory, dob: editDob,
        }),
      })
      const data = await res.json()
      if (data.success) {
        onUserUpdate(data); setEditing(false)
        setSuccess("Profile updated.")
        setTimeout(() => setSuccess(""), 3000)
      } else { setError(data.error || "Failed to update profile.") }
    } catch { setError("Could not connect to server.") }
    finally { setSaving(false) }
  }

  const initials = getInitials(user?.name)

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white">My Profile</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your account information</p>
      </div>

      {/* Main card */}
      <div className="border border-white/8 rounded-lg p-6 bg-white/[0.02] mb-4">
        {/* Avatar row */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded bg-slate-700 flex items-center justify-center flex-shrink-0">
            <span className="text-lg font-bold text-white">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-semibold text-white truncate">{user?.name || "—"}</h2>
            <p className="text-sm text-slate-400 truncate">{user?.email || "—"}</p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded text-xs bg-blue-500/10 text-blue-300 border border-blue-500/20">
              {user?.category || "General"}
            </span>
          </div>
          {!editing && (
            <button
              onClick={startEdit}
              className="flex items-center gap-2 px-3 py-2 rounded btn-primary text-white text-sm font-medium cursor-pointer flex-shrink-0"
            >
              <Edit2 size={13} /> Edit
            </button>
          )}
        </div>

        {success && (
          <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded px-3 py-2 mb-4">
            {success}
          </p>
        )}

        {/* View mode */}
        {!editing && (
          <div>
            <InfoRow icon={Mail}     label="Email"         value={user?.email} />
            <InfoRow icon={Phone}    label="Phone"         value={user?.phone} />
            <InfoRow icon={MapPin}   label="State"         value={user?.state} />
            <InfoRow icon={Shield}   label="Category"      value={user?.category} />
            <InfoRow icon={Calendar} label="Date of Birth" value={formatDate(user?.dob)} />
          </div>
        )}

        {/* Edit mode */}
        {editing && (
          <div className="space-y-3">
            {/* Name */}
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Full Name</label>
              <div className="relative">
                <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input type="text" value={editName} onChange={e => setEditName(e.target.value)}
                  placeholder="Full name" className={inputCls} />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Phone</label>
              <div className="relative">
                <Phone size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input type="tel" value={editPhone} onChange={e => setEditPhone(e.target.value)}
                  placeholder="Phone number" className={inputCls} />
              </div>
            </div>

            {/* State */}
            <div>
              <label className="text-xs text-slate-500 mb-1 block">State</label>
              <div className="relative">
                <MapPin size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <select value={editState} onChange={e => setEditState(e.target.value)}
                  className={`${inputCls} appearance-none cursor-pointer`}>
                  <option value="" className="bg-[#0B0F14]">Select state</option>
                  {INDIAN_STATES.map(s => (
                    <option key={s} value={s} className="bg-[#0B0F14]">{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category + DOB */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Category</label>
                <div className="relative">
                  <Shield size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                  <select value={editCategory} onChange={e => setEditCategory(e.target.value)}
                    className={`${inputCls} appearance-none cursor-pointer`}>
                    {CATEGORIES.map(c => (
                      <option key={c} value={c} className="bg-[#0B0F14]">{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Date of Birth</label>
                <input type="date" value={editDob} onChange={e => setEditDob(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 transition-colors" />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{error}</p>
            )}

            <div className="flex gap-3 pt-1">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 btn-primary text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <><Save size={13} /> Save Changes</>
                }
              </button>
              <button
                onClick={() => setEditing(false)}
                className="px-4 py-2.5 rounded text-sm text-slate-400 hover:text-slate-200 bg-white/5 hover:bg-white/8 transition-colors cursor-pointer flex items-center gap-2"
              >
                <X size={13} /> Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Account info */}
      <div className="border border-white/8 rounded-lg p-5 bg-white/[0.02]">
        <h3 className="text-sm font-medium text-slate-400 mb-4 flex items-center gap-2">
          <Clock size={13} className="text-slate-600" /> Account Info
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded bg-white/3 border border-white/5">
            <p className="text-xs text-slate-500 mb-0.5">Member Since</p>
            <p className="text-sm text-slate-200">{formatDate(user?.created_at?.split(" ")[0])}</p>
          </div>
          <div className="p-3 rounded bg-white/3 border border-white/5">
            <p className="text-xs text-slate-500 mb-0.5">Account ID</p>
            <p className="text-xs text-slate-400 font-mono truncate">{user?.user_id?.slice(0, 16)}…</p>
          </div>
        </div>
      </div>
    </div>
  )
}

