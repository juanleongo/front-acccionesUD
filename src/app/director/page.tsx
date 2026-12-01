import { AdminPanel } from '@/features/admin';

export const metadata = { title: 'Portal de dirección | Acciones UD' };

export default function DirectorPage() {
  return <AdminPanel requiredRole="director" />;
}
