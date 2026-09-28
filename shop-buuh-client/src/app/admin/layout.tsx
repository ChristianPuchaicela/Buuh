import type { Metadata } from 'next';
import { NO_INDEX } from '@/lib/site';
import AdminGate from './AdminGate';

// Panel de admin: fuera de Google (spec 015). El acceso lo controla AdminGate (RequireAuth ADMIN).
export const metadata: Metadata = { title: 'Admin', robots: NO_INDEX };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
