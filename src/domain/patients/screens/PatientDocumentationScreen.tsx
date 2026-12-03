import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useTabBarSpace } from '@/components/AppTabs';
import { ThemedText } from '@/components/ThemedText';
import { SegmentedControl, type Segment } from '@/components/ui/SegmentedControl';
import { TabPanel } from '@/components/ui/TabPanel';
import { Spacing } from '@/constants/Theme';
import { PatientNotesList, ProgressScheduleCard } from '@/domain/notes/components/PatientNotesList';
import { usePatientNotes, useProgressSchedule } from '@/domain/notes/hooks/usePatientNotes';
import { useRoutePatient } from '@/domain/patients/hooks/usePatients';
import { useTheme } from '@/hooks/useTheme';

type DocumentationTab = 'daily' | 'evaluation' | 'progress' | 'discharge';

const TABS: readonly Segment<DocumentationTab>[] = [
  { value: 'daily', label: 'Daily notes' },
  { value: 'evaluation', label: 'Evaluation & care plan' },
  { value: 'progress', label: 'Progress notes' },
  { value: 'discharge', label: 'Discharge notes' },
];

const NOTE_TYPES: Record<DocumentationTab, string> = {
  daily: 'daily_note',
  evaluation: 'evaluation,care_plan',
  progress: 'progress_note',
  discharge: 'discharge_summary',
};

const EMPTY: Record<DocumentationTab, string> = {
  daily: 'No daily notes yet.',
  evaluation: 'No evaluations or care plans yet.',
  progress: 'No progress notes yet.',
  discharge: 'No discharge notes yet.',
};

export default function PatientDocumentationScreen() {
  const theme = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { patient } = useRoutePatient();
  const [tab, setTab] = useState<DocumentationTab>('daily');
  const notes = usePatientNotes(patient?.id, NOTE_TYPES[tab]);
  const schedule = useProgressSchedule(patient?.id, tab === 'progress');

  if (!patient) return null;

  return (
    <View style={styles.container}>
      <View style={[styles.band, { backgroundColor: theme.backgroundScreen }]}>
        <SegmentedControl scrollable segments={TABS} value={tab} onChange={setTab} />
      </View>
      <TabPanel tab={tab}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace + Spacing.four }]}
          refreshControl={
            <RefreshControl refreshing={notes.loading && notes.loaded} onRefresh={notes.refresh} />
          }
          showsVerticalScrollIndicator={false}>
          {tab === 'progress' ? <ProgressScheduleCard items={schedule.items} /> : null}
          <PatientNotesList
            key={tab}
            notes={notes.notes}
            loading={notes.loading}
            loaded={notes.loaded}
            error={notes.error}
            hasMore={notes.hasMore}
            empty={EMPTY[tab]}
            onRetry={notes.refresh}
            onLoadMore={notes.loadMore}
          />
          <ThemedText themeColor="textSecondary" style={styles.hint}>
            To write a note, open the visit from the schedule and tap Start or Continue.
          </ThemedText>
        </ScrollView>
      </TabPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  band: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  hint: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
  },
});
