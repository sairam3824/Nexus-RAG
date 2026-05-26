'use client';

import { useEffect, useState } from 'react';
import { MoonStar, SunMedium } from 'lucide-react';
import { useTheme } from 'next-themes';

import { Button } from '@/components/ui/button';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Button variant="secondary" size="sm" disabled>
        <SunMedium className="mr-2 h-4 w-4" />
        Theme
      </Button>
    );
  }

  const isDark = resolvedTheme !== 'light';

  return (
    <Button variant="secondary" size="sm" onClick={() => setTheme(isDark ? 'light' : 'dark')}>
      {isDark ? <SunMedium className="mr-2 h-4 w-4" /> : <MoonStar className="mr-2 h-4 w-4" />}
      {isDark ? 'Light mode' : 'Dark mode'}
    </Button>
  );
}
