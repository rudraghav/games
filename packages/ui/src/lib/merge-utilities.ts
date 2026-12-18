import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Support the public cn helper for callers that combine conflicting Tailwind utilities.
export function mergeUtilities(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
