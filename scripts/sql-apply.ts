import type { NeonQueryFunction } from '@neondatabase/serverless';

import { readFileSync } from 'node:fs';

type SqlClient = NeonQueryFunction<false, false>;

function statements(file: string): string[] {
  return readFileSync(file, 'utf8')
    .split(/;\n/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => (part.endsWith(';') ? part : `${part};`));
}

export function logTargetHost(label: string, dbUrl: string) {
  // Forensics, not credentials: log which host is about to be reset.
  console.log(`${label} target host: ${new URL(dbUrl).hostname}`);
}

export async function applySqlFiles(sql: SqlClient, files: string[]) {
  for (const file of files) {
    const codes = statements(file)
      .map((part) =>
        part
          .split('\n')
          .filter((line) => !line.trim().startsWith('--'))
          .join('\n')
          .trim()
      )
      .filter((code) => code && !/^BEGIN;?$/i.test(code) && !/^COMMIT;?$/i.test(code));

    // One non-interactive transaction: a mid-sequence failure rolls everything
    // back instead of leaving a half-reset database behind.
    await sql.transaction((txn) => codes.map((code) => txn.query(code)));
    console.log(`applied ${file}`);
  }
}
