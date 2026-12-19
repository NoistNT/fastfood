export interface NormalizedThrownError {
  name: string;
  message: string;
  stack?: string;
  digest?: string;
}

function nonEmptyStringProperty(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** Normalizes React error-boundary payloads (Errors or arbitrary throws). */
export function normalizeThrownError(error: unknown): NormalizedThrownError {
  if (error instanceof Error) {
    const record = error as unknown as Record<string, unknown>;
    return {
      name: nonEmptyStringProperty(record, 'name') ?? 'Error',
      message: nonEmptyStringProperty(record, 'message') ?? String(error),
      stack: nonEmptyStringProperty(record, 'stack'),
      digest: nonEmptyStringProperty(record, 'digest'),
    };
  }
  const record =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : null;
  const fallbackMessage = typeof error === 'string' ? error : 'Unknown error';
  return {
    name: (record && nonEmptyStringProperty(record, 'name')) ?? 'Error',
    message: (record && nonEmptyStringProperty(record, 'message')) ?? fallbackMessage,
    stack: record ? nonEmptyStringProperty(record, 'stack') : undefined,
    digest: record ? nonEmptyStringProperty(record, 'digest') : undefined,
  };
}
