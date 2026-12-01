import { AdminPanel } from '@/features/admin';

export const metadata = { title: 'Portal de auditoría | Acciones UD' };

export default function AuditorPage() {
  return <AdminPanel requiredRole="auditor_analyst" />;
}
