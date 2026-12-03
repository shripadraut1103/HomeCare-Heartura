import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { router } from 'expo-router';
import { useRef } from 'react';
import { FlatList, StyleSheet, View, type ListRenderItem } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarSpace } from '@/components/AppTabs';
import { ThemedView } from '@/components/ThemedView';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Spacing } from '@/constants/Theme';
import { GreetingCard } from '@/domain/home/components/GreetingCard';
import { HomeHeader } from '@/domain/home/components/HomeHeader';
import { NewCaseCard } from '@/domain/home/components/NewCaseCard';
import { QuickActions } from '@/domain/home/components/QuickActions';
import { UnscheduledPatientsBanner } from '@/domain/home/components/UnscheduledPatientsBanner';
import { VisitTimelineItem } from '@/domain/home/components/VisitTimelineItem';
import { VisitInProgressCard } from '@/domain/home/components/VisitInProgressCard';
import { useHomeSummary } from '@/domain/home/hooks/useHomeSummary';
import type { HomeStat } from '@/domain/home/interfaces/HomeInterfaces';
import { NotificationsSheet } from '@/domain/notifications/components/NotificationsSheet';
import { useUnreadNotifications } from '@/domain/notifications/hooks/useNotifications';
import {
  VisitDetailsSheet,
  type VisitDetailsSheetData,
} from '@/domain/visits/components/VisitDetailsSheet';
import { ScheduleEmptyState } from '@/domain/schedule/components/ScheduleEmptyState';
import { weekRange } from '@/domain/visits/appointmentMapper';
import { useTodaysVisits, useVisitsLoader } from '@/domain/visits/hooks/useVisits';
import type { Visit } from '@/domain/visits/interfaces/VisitInterfaces';
import { useAppSelector } from '@/store/hooks';
import { getGreeting } from '@/utils/dateFormat';
import { getFirstName } from '@/utils/nameFormat';

const CONTENT_MAX_WIDTH = 720;

const keyExtractor = (visit: Visit) => visit.id;

export default function HomeScreen() {
  const summary = useHomeSummary();
  const tabBarSpace = useTabBarSpace();
  const unread = useUnreadNotifications();
  const notificationsSheet = useRef<BottomSheetModal<undefined>>(null);
  const visitDetailsSheet = useRef<BottomSheetModal<VisitDetailsSheetData>>(null);
  const visitsLoad = useVisitsLoader(weekRange(new Date()));
  const todaysVisits = useTodaysVisits();
  const now = new Date();
  const visitCount = todaysVisits.length;

  const adHocIds = useAppSelector((state) => state.preferences.adHocVisitIds ?? []);
  const inVisit = currentVisit(todaysVisits, adHocIds);

  const goToSchedule = () => router.navigate('/schedule');
  const openVisit = (visitId: string) => visitDetailsSheet.current?.present({ visitId });
  const openStat = (stat: HomeStat) => {
    if (stat.id === 'notes') router.push({ pathname: '/notes', params: { tab: 'pending' } });
    if (stat.id === 'progress') router.push({ pathname: '/notes', params: { tab: 'progress' } });
    if (stat.id === 'requests') router.push('/patient-requests');
  };

  const listHeader = (
    <View style={styles.listHeader}>
      {inVisit ? (
        <VisitInProgressCard
          visit={inVisit}
          adHoc={adHocIds.includes(inVisit.id)}
          onContinue={() => continueVisit(inVisit)}
        />
      ) : null}
      <GreetingCard
        greeting={getGreeting(now)}
        firstName={getFirstName(summary.providerName)}
        stats={summary.stats}
        onStatPress={openStat}
      />
      <View style={styles.actions}>
        <UnscheduledPatientsBanner
          count={summary.unscheduledPatients}
          onSchedulePress={goToSchedule}
        />
        <QuickActions
          onCreateVisitPress={() =>
            router.push({ pathname: '/create-visit', params: { adHoc: '1' } })
          }
          onSchedulePress={goToSchedule}
        />
      </View>
      <SectionHeader
        title="Today’s schedule"
        count={visitCount}
        actionLabel="See all"
        onActionPress={goToSchedule}
      />
    </View>
  );

  const listFooter =
    summary.newCases.length > 0 ? (
      <View style={styles.listFooter}>
        <SectionHeader title="New cases" count={summary.newCases.length} />
        {summary.newCases.map((newCase) => (
          <NewCaseCard key={newCase.id} newCase={newCase} onPress={goToSchedule} />
        ))}
      </View>
    ) : undefined;

  const renderVisit: ListRenderItem<Visit> = ({ item, index }) => (
    <VisitTimelineItem
      visit={item}
      isFirst={index === 0}
      isLast={index === visitCount - 1}
      onPress={(visit) => openVisit(visit.id)}
    />
  );

  return (
    <ThemedView type="backgroundScreen" style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <View style={styles.header}>
          <HomeHeader
            date={now}
            unreadNotifications={unread.total}
            onNotificationsPress={() => notificationsSheet.current?.present()}
          />
        </View>
        <FlatList
          data={todaysVisits}
          keyExtractor={keyExtractor}
          renderItem={renderVisit}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <ScheduleEmptyState
              filtered={false}
              loading={visitsLoad.loading}
              error={visitsLoad.error}
              onRetry={visitsLoad.retry}
              emptyTitle="No visits today"
              emptyMessage="Use Create Visit for a visit at the point of care."
            />
          }
          ListFooterComponent={listFooter}
          ItemSeparatorComponent={VisitSeparator}
          contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
          showsVerticalScrollIndicator={false}
        />
      </SafeAreaView>
      <NotificationsSheet ref={notificationsSheet} onOpenVisit={openVisit} />
      <VisitDetailsSheet ref={visitDetailsSheet} />
    </ThemedView>
  );
}

function currentVisit(visits: readonly Visit[], adHocIds: readonly string[]) {
  const open = visits.filter((visit) => visit.status === 'inProgress');
  return (
    open.find((visit) => adHocIds.includes(visit.id)) ??
    [...open].sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0]
  );
}

function continueVisit(visit: Visit) {
  const next = visit.nextStep;
  if (next?.assessmentId) {
    router.push({ pathname: '/note/[id]', params: { id: next.assessmentId } });
    return;
  }
  router.push({
    pathname: '/start-note',
    params: next ? { appointment: visit.id, noteType: next.noteType } : { appointment: visit.id },
  });
}

function VisitSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  header: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  listHeader: {
    gap: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
  },
  listFooter: {
    gap: Spacing.three - Spacing.one,
    paddingTop: Spacing.five,
  },
  actions: {
    gap: Spacing.three - Spacing.one,
  },
  separator: {
    // Must match the rail overhang in VisitTimelineItem so the line stays continuous.
    height: Spacing.three,
  },
});
