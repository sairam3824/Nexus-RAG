import * as React from 'react';

import { cn } from '@/lib/utils';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'shell-panel rounded-[30px] p-6',
        className,
      )}
      {...props}
    />
  );
}
