import { useEffect, useState } from 'react';

import type { ApiPatientDocument } from '@/domain/patients/interfaces/PatientApi';
import PatientService from '@/domain/patients/store/services/PatientServices';

const LIST_FAILED = 'Couldn’t load the ISP documents.';
const FILE_FAILED = 'Couldn’t open this ISP.';

type Result<T> = { key: string; data: T | null; error: string | null };

const sortKey = (document: ApiPatientDocument) =>
  Date.parse(document.document_date ?? document.uploaded_at) || 0;

export const newestFirst = (documents: readonly ApiPatientDocument[]) =>
  documents
    .filter((document) => document.category === 'isp')
    .sort((a, b) => sortKey(b) - sortKey(a));

function settle<T>(requestKey: string | null, result: Result<T> | null) {
  const current = result?.key === requestKey ? result : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: requestKey !== null && current === null,
  };
}

export function useIspDocuments(patientId: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<ApiPatientDocument[]> | null>(null);
  const requestKey = patientId ? `${patientId}#${attempt}` : null;

  useEffect(() => {
    if (!patientId || !requestKey) return;
    let active = true;
    void PatientService.getDocuments(patientId, { category: 'isp' }).then((response) => {
      if (!active) return;
      setResult(
        'error' in response
          ? { key: requestKey, data: null, error: response.error || LIST_FAILED }
          : { key: requestKey, data: newestFirst(response.data.results), error: null }
      );
    });
    return () => {
      active = false;
    };
  }, [patientId, requestKey]);

  return { ...settle(requestKey, result), retry: () => setAttempt((count) => count + 1) };
}

export function useIspFileUrl(patientId: string | undefined, documentId: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<string> | null>(null);
  const requestKey = patientId && documentId ? `${patientId}/${documentId}#${attempt}` : null;

  useEffect(() => {
    if (!patientId || !documentId || !requestKey) return;
    let active = true;
    void PatientService.getDocument(patientId, documentId).then((response) => {
      if (!active) return;
      const url = 'error' in response ? null : (response.data.url ?? response.data.download_url);
      const error = 'error' in response ? response.error : null;
      setResult({ key: requestKey, data: url, error: url ? null : error || FILE_FAILED });
    });
    return () => {
      active = false;
    };
  }, [patientId, documentId, requestKey]);

  return { ...settle(requestKey, result), retry: () => setAttempt((count) => count + 1) };
}
