import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind class names. Use in new Class 5 files. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
