import { useData } from '@/hooks/useData';

/** All-time focus totals per day (see DataContextValue.dailyTotals). */
export function useDailyTotals() {
  const { dailyTotals, loading, summariesBuilding } = useData();
  return { daily: dailyTotals, loading: loading.daily || loading.sessions, summariesBuilding };
}
