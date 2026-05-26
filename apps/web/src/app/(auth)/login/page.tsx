import Link from 'next/link';

import { AuthForm } from '@/components/dashboard/auth-form';
import { Card } from '@/components/ui/card';

export default function LoginPage() {
  return (
    <Card className="flex items-center">
      <div className="w-full">
        <p className="text-sm text-slate-400">Sign in</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">Enter your workspace</h2>
        <p className="mt-3 text-sm text-slate-400">Use your server-managed account credentials to access the dashboard.</p>
        <div className="mt-8">
          <AuthForm mode="login" />
        </div>
        <p className="mt-6 text-sm text-slate-400">
          Need a new workspace?{' '}
          <Link href="/register" className="text-cyan-300 hover:text-cyan-200">
            Create an account
          </Link>
        </p>
      </div>
    </Card>
  );
}
