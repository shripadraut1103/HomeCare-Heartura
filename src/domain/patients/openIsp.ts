import { router } from 'expo-router';

export const openIsp = (patientId: string, patientName: string) =>
  router.push({ pathname: '/isp/[id]', params: { id: patientId, name: patientName } });
