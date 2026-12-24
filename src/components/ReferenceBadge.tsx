'use client';

import React from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ReferenceBadgeProps {
  reference?: string;
  className?: string;
}

export function ReferenceBadge({ reference, className }: ReferenceBadgeProps) {
  const clean = reference?.trim();
  if (!clean) return null;

  return (
    <div
      className={cn(
        'rounded-xl border border-sky-200/85 dark:border-sky-800/70 bg-sky-50/85 dark:bg-sky-950/35 px-3.5 py-2.5 flex items-start gap-2.5 text-xs leading-relaxed text-sky-950 dark:text-sky-200',
        className
      )}
    >
      <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
      <div className="min-w-0">
        <span className="font-semibold text-sky-900 dark:text-sky-300">Nguồn tham khảo: </span>
        <span>{clean}</span>
      </div>
    </div>
  );
}
