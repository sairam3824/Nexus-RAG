import * as React from 'react';

import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'field-shell h-12 w-full rounded-[20px] px-4 text-sm outline-none focus:ring-2 focus:ring-cyan-400/20',
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';
