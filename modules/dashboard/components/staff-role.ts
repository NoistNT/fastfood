export function getStaffRoleLabel(t: (key: string) => string, role: string | null): string {
  if (!role) return '—';
  if (role === 'admin') return t('form.roleAdmin');
  if (role === 'staff') return t('form.roleStaff');
  if (role === 'delivery') return t('form.roleDelivery');
  return role;
}
