import { DataProvider } from '@/lib/data';
import { AppShell } from '@/components/layout/AppShell';

/** The signed-in app: data listeners plus the shell. Loaded on demand (see App.tsx). */
export function SignedInApp() {
  return (
    <DataProvider>
      <AppShell />
    </DataProvider>
  );
}
