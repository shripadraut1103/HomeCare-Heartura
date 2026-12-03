import { useEffect, useState } from 'react';

import type { ApiUnitsSummary } from '@/domain/schedule/interfaces/BookingApi';
import type { ApiVisitHistoryEntry } from '@/domain/visits/interfaces/AppointmentApi';
import VisitService from '@/domain/visits/store/services/VisitServices';

type Extras = {
  key: string;
  history: ApiVisitHistoryEntry[] | null;
  units: ApiUnitsSummary | null;
};

export function useVisitExtras(visitId: string | undefined, version: number | undefined) {
  const key = visitId ? `${visitId}:${version ?? ''}` : '';
  const [state, setState] = useState<Extras | null>(null);

  useEffect(() => {
    if (!key || !visitId) return;
    let active = true;
    void Promise.all([VisitService.getHistory(visitId), VisitService.getUnits(visitId)]).then(
      ([history, units]) => {
        if (!active) return;
        setState({
          key,
          history: 'error' in history ? null : history.data,
          units: 'error' in units ? null : units.data,
        });
      }
    );
    return () => {
      active = false;
    };
  }, [key, visitId]);

  const current = state?.key === key ? state : null;
  return {
    history: current?.history ?? null,
    units: current?.units ?? null,
    loading: Boolean(key) && !current,
  };
}
