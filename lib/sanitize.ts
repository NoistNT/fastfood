// Sanitize general text input (remove control characters and excessive whitespace)
export function sanitizeText(input: string): string {
  // Remove control characters by filtering them out
  const cleaned = input
    .split('')
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code >= 32 && code !== 127; // Keep printable characters, exclude DEL
    })
    .join('');
  return cleaned.replace(/\s+/g, ' ').trim();
}

// Sanitize email (basic validation and normalization)
export function sanitizeEmail(email: string): string {
  return email.toLowerCase().trim().replace(/\s+/g, ''); // Remove any whitespace
}

// General input sanitization based on type
export function sanitizeInput(input: string, type: 'text' | 'email' = 'text'): string {
  if (!input || typeof input !== 'string') return '';

  switch (type) {
    case 'email':
      return sanitizeEmail(input);
    case 'text':
    default:
      return sanitizeText(input);
  }
}
