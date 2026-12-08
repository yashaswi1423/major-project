import { useState } from "react"
import { User, Mail, Phone, MapPin, Calendar, Edit2, Save, X, Shield, Clock, Lock, Eye, EyeOff, Trash2 } from "lucide-react"
import { apiJson } from "../api"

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
  // parse YYYY-MM-DD as a local date (new Date("YYYY-MM-DD") is UTC midnight)
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T00:00:00`) : new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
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

export default function Profile({ user, onUserUpdate, onAccountDeleted }) {
  const [editing,      setEditing]      = useState(false)
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState("")
  const [success,      setSuccess]      = useState("")
  const [editName,     setEditName]     = useState(user?.name     || "")
  const [editPhone,    setEditPhone]    = useState(user?.phone    || "")
  const [editState,    setEditState]    = useState(user?.state    || "")
  const [editCategory, setEditCategory] = useState(user?.category || "General")
  const [editDob,      setEditDob]      = useState(user?.dob      || "")

  // Change password state
  const [showPwSection, setShowPwSection] = useState(false)
  const [oldPassword,   setOldPassword]   = useState("")
  const [newPassword,   setNewPassword]   = useState("")
  const [confirmPw,     setConfirmPw]     = useState("")
  const [showOldPw,     setShowOldPw]     = useState(false)
  const [showNewPw,     setShowNewPw]     = useState(false)
  const [pwSaving,      setPwSaving]      = useState(false)
  const [pwError,       setPwError]       = useState("")
  const [pwSuccess,     setPwSuccess]     = useState("")

  // Delete account state
  const [showDelete,    setShowDelete]    = useState(false)
  const [deletePw,      setDeletePw]      = useState("")
  const [deleting,      setDeleting]      = useState(false)
  const [deleteError,   setDeleteError]   = useState("")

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
      const res  = await apiJson("/api/auth/profile", "PUT", {
        name: editName.trim(), phone: editPhone.trim(), state: editState,
        category: editCategory, dob: editDob,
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

  async function handleChangePassword() {
    setPwError(""); setPwSuccess("")
    if (!oldPassword || !newPassword || !confirmPw) { setPwError("All password fields are required."); return }
    if (newPassword.length < 6) { setPwError("New password must be at least 6 characters."); return }
    if (newPassword !== confirmPw) { setPwError("New passwords do not match."); return }
    setPwSaving(true)
    try {
      const res  = await apiJson("/api/auth/change_password", "POST", {
        old_password: oldPassword, new_password: newPassword,
      })
      const data = await res.json()
      if (data.success) {
        // old sessions are invalidated by the server; keep this one with the new token
        if (data.token) onUserUpdate({ token: data.token })
        setPwSuccess("Password changed successfully.")
        setOldPassword(""); setNewPassword(""); setConfirmPw("")
        setTimeout(() => { setPwSuccess(""); setShowPwSection(false) }, 3000)
      } else { setPwError(data.error || "Failed to change password.") }
    } catch { setPwError("Could not connect to server.") }
    finally { setPwSaving(false) }
  }

  async function handleDeleteAccount() {
    setDeleteError("")
    if (!deletePw) { setDeleteError("Enter your password to confirm."); return }
    if (!window.confirm("Permanently delete your account, chats and documents? This cannot be undone.")) return
    setDeleting(true)
    try {
      const res  = await apiJson("/api/auth/account", "DELETE", { password: deletePw })
      const data = await res.json()
      if (data.success) onAccountDeleted?.()
      else setDeleteError(data.error || "Could not delete account.")
    } catch { setDeleteError("Could not connect to server.") }
    finally { setDeleting(false) }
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
      <div className="border border-white/8 rounded-lg p-5 bg-white/[0.02] mb-4">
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

      {/* Change Password */}
      <div className="border border-white/8 rounded-lg p-5 bg-white/[0.02]">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-medium text-slate-400 flex items-center gap-2">
            <Lock size={13} className="text-slate-600" /> Change Password
          </h3>
          <button
            onClick={() => { setShowPwSection(v => !v); setPwError(""); setPwSuccess("") }}
            className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer transition-colors"
          >
            {showPwSection ? "Cancel" : "Change"}
          </button>
        </div>

        {!showPwSection && (
          <p className="text-xs text-slate-600">Update your account password.</p>
        )}

        {showPwSection && (
          <div className="mt-3 space-y-3">
            {/* Current password */}
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Current Password</label>
              <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  type={showOldPw ? "text" : "password"}
                  value={oldPassword}
                  onChange={e => setOldPassword(e.target.value)}
                  placeholder="Current password"
                  className={`${inputCls} pr-10`}
                />
                <button type="button" onClick={() => setShowOldPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer">
                  {showOldPw ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </div>
            {/* New password */}
            <div>
              <label className="text-xs text-slate-500 mb-1 block">New Password</label>
              <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  type={showNewPw ? "text" : "password"}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className={`${inputCls} pr-10`}
                />
                <button type="button" onClick={() => setShowNewPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer">
                  {showNewPw ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </div>
            {/* Confirm new password */}
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Confirm New Password</label>
              <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  type="password"
                  value={confirmPw}
                  onChange={e => setConfirmPw(e.target.value)}
                  placeholder="Repeat new password"
                  className={inputCls}
                />
              </div>
            </div>

            {pwError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{pwError}</p>
            )}
            {pwSuccess && (
              <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded px-3 py-2">{pwSuccess}</p>
            )}

            <button
              onClick={handleChangePassword}
              disabled={pwSaving}
              className="w-full btn-primary text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {pwSaving
                ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : <><Save size={13} /> Update Password</>
              }
            </button>
          </div>
        )}
      </div>

      {/* Delete account */}
      <div className="border border-red-500/20 rounded-lg p-5 bg-red-500/[0.03] mt-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-medium text-red-300 flex items-center gap-2">
            <Trash2 size={13} /> Delete Account
          </h3>
          <button
            onClick={() => { setShowDelete(v => !v); setDeleteError(""); setDeletePw("") }}
            className="text-xs text-red-400 hover:text-red-300 cursor-pointer transition-colors"
          >
            {showDelete ? "Cancel" : "Delete"}
          </button>
        </div>
        <p className="text-xs text-slate-500">
          Permanently removes your profile, chat history, saved schemes and uploaded documents.
        </p>
        {showDelete && (
          <div className="mt-3 space-y-3">
            <div className="relative">
              <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input type="password" value={deletePw} onChange={e => setDeletePw(e.target.value)}
                placeholder="Enter your password to confirm" className={inputCls} />
            </div>
            {deleteError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{deleteError}</p>
            )}
            <button
              onClick={handleDeleteAccount}
              disabled={deleting}
              className="w-full bg-red-600 hover:bg-red-500 text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {deleting
                ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : <><Trash2 size={13} /> Permanently Delete My Account</>
              }
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

