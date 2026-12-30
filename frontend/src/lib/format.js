export const ROLE_BADGE_STYLES = {
  admin: 'bg-purple-50 text-purple-700 border-purple-200',
  doctor: 'bg-teal-50 text-teal-700 border-teal-200',
  patient: 'bg-sky-50 text-sky-700 border-sky-200',
};

export const STATUS_BADGE_STYLES = {
  booked: 'bg-amber-50 text-amber-700 border-amber-200',
  checked_in: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  in_consultation: 'bg-teal-50 text-teal-700 border-teal-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function formatStatus(status) {
  return String(status || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatCurrency(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  return `₹${num.toFixed(0)}`;
}

export function getId(obj) {
  return obj?.id ?? obj?._id ?? '';
}
