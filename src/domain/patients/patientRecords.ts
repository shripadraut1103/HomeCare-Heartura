import type { RecordDiscipline } from '@/domain/patients/interfaces/PatientInterfaces';

export const SERVICE_NAME: Record<RecordDiscipline, string> = {
  OT: 'Occupational therapy',
  PT: 'Physical therapy',
  Speech: 'Speech therapy',
};

export const disciplineCode = (discipline: string) =>
  (Object.keys(SERVICE_NAME) as RecordDiscipline[]).find(
    (code) => SERVICE_NAME[code] === discipline
  ) ?? discipline;
