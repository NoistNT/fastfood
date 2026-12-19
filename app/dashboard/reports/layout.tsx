import { QueryProvider } from '@/modules/core/components/query-provider';

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return <QueryProvider>{children}</QueryProvider>;
}
