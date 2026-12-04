export const PO_STATUSES = [
  'ALL',
  'DRAFT',
  'APPROVED',
  'ORDERED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CANCELLED',
];

export const PO_STATUS_STYLES = {
  DRAFT: { label: 'Draft', color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' },
  APPROVED: { label: 'Approved', color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe' },
  ORDERED: { label: 'Ordered', color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
  PARTIALLY_RECEIVED: { label: 'Partially Received', color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
  RECEIVED: { label: 'Received', color: '#047857', bg: '#ecfdf5', border: '#a7f3d0' },
  CANCELLED: { label: 'Cancelled', color: '#b91c1c', bg: '#fef2f2', border: '#fecaca' },
};
