import Link from 'next/link';

import { AuthForm } from '@/components/dashboard/auth-form';
import { Card } from '@/components/ui/card';

export default function RegisterPage() {
  return (
    <Card className="flex items-center">
      <div className="w-full">
        <p className="text-sm text-slate-400">Create workspace</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">Launch a new knowledge cockpit</h2>
        <p className="mt-3 text-sm text-slate-400">
          This creates a self-hostable account backed by the FastAPI identity service and server-only secrets.
        </p>
        <div className="mt-8">
          <AuthForm mode="register" />
        </div>
        <p className="mt-6 text-sm text-slate-400">
          Already have access?{' '}
          <Link href="/login" className="text-cyan-300 hover:text-cyan-200">
            Sign in
          </Link>
        </p>
      </div>
    </Card>
  );
}
