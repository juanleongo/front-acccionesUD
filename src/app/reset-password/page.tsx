import type { Metadata } from 'next';
import { PasswordResetForm } from '@/features/login';

export const metadata: Metadata = {
  title: 'Nueva contraseña | Acciones UD',
  description:
    'Crea una contraseña nueva para tu cuenta de Acciones UD desde el enlace seguro enviado a tu correo.',
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = params.token;
  const token = Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '');
  return <PasswordResetForm token={token} />;
}
