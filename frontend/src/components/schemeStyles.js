import {
  Users, Home, GraduationCap, Briefcase, Heart, Wheat, Shield, IndianRupee, Landmark,
} from 'lucide-react'

// Icon + colour per scheme category (schemes.json uses education / finance / employment)
export const schemeIcons = {
  education:   GraduationCap,
  finance:     Landmark,
  employment:  Briefcase,
  housing:     Home,
  health:      Heart,
  agriculture: Wheat,
  pension:     Users,
  insurance:   Shield,
  welfare:     IndianRupee,
}

export const categoryColors = {
  education:   { bg: 'bg-teal-500/10',    text: 'text-teal-400',    border: 'border-teal-500/20'    },
  finance:     { bg: 'bg-amber-500/10',   text: 'text-amber-400',   border: 'border-amber-500/20'   },
  employment:  { bg: 'bg-blue-500/10',    text: 'text-blue-400',    border: 'border-blue-500/20'    },
  housing:     { bg: 'bg-blue-500/10',    text: 'text-blue-400',    border: 'border-blue-500/20'    },
  health:      { bg: 'bg-rose-500/10',    text: 'text-rose-400',    border: 'border-rose-500/20'    },
  agriculture: { bg: 'bg-green-500/10',   text: 'text-green-400',   border: 'border-green-500/20'   },
  pension:     { bg: 'bg-cyan-500/10',    text: 'text-cyan-400',    border: 'border-cyan-500/20'    },
  insurance:   { bg: 'bg-slate-500/10',   text: 'text-slate-400',   border: 'border-slate-500/20'   },
  welfare:     { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20' },
}

export const DefaultSchemeIcon = Users
