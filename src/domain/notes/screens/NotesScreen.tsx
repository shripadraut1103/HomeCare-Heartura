import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type ListRenderItem,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarSpace } from '@/components/AppTabs';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Radius, Spacing } from '@/constants/Theme';
import type { ApiVisitLogRow } from '@/domain/logs/interfaces/LogApi';
import { visitLogDates } from '@/domain/logs/logMapper';
import LogService from '@/domain/logs/store/services/LogServices';
import { formatIsoDate, formatTimeText } from '@/domain/notes/formatAnswer';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/utils/haptics';

const LOOK_BACK_DAYS = 30;

type LoadState =
  | { kind: 'loading' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; rows: ApiVisitLogRow[] };

const keyExtractor = (row: ApiVisitLogRow) => row.id;

export default function NotesScreen() {
  const theme = useTheme();
  const tabBarSpace = useTabBarSpace();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const load = useCallback(() => {
    let active = true;
    const { date_from, date_to } = visitLogDates(LOOK_BACK_DAYS);
    void LogService.getVisitLog(date_from, date_to).then((result) => {
      if (!active) return;
      if ('error' in result) {
        setState((current) =>
          current.kind === 'ready' ? current : { kind: 'failed', message: result.error }
        );
        return;
      }
      setState({
        kind: 'ready',
        rows: result.data.results.filter((row) => row.note_status !== 'signed'),
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(load);

  const rows = state.kind === 'ready' ? state.rows : [];
  const subtitle =
    state.kind === 'ready'
      ? `${rows.length} ${rows.length === 1 ? 'visit' : 'visits'} without a signed note · last ${LOOK_BACK_DAYS} days`
      : undefined;

  const renderRow: ListRenderItem<ApiVisitLogRow> = ({ item }) => {
    const draft = item.note_status === 'draft';
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.patient.name}, ${item.visit_type_label}, ${item.note_label}`}
        onPress={() => {
          haptics.tap();
          router.push({ pathname: '/start-note', params: { appointment: item.id } });
        }}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: theme.background, borderColor: theme.border },
          pressed && styles.pressed,
        ]}>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <ThemedText style={styles.title} numberOfLines={1}>
              {item.patient.name}
            </ThemedText>
            <Pill
              label={item.note_label}
              dot
              color={draft ? 'toneAmberFg' : 'toneRedFg'}
              backgroundColor={draft ? 'toneAmberBg' : 'toneRedBg'}
            />
          </View>
          <ThemedText themeColor="textSecondary" style={styles.line}>
            {[item.service_label, item.visit_type_label].filter(Boolean).join(' · ')}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.line}>
            {formatIsoDate(item.date)} · {formatTimeText(item.clock_in ?? item.start_time)} –{' '}
            {formatTimeText(item.clock_out ?? item.end_time)}
          </ThemedText>
        </View>
        <Icon
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={18}
          color={theme.textSecondary}
        />
      </Pressable>
    );
  };

  return (
    <ThemedView type="backgroundScreen" style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <ScreenHeader title="Pending notes" subtitle={subtitle} />
        {state.kind === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator />
          </View>
        ) : state.kind === 'failed' ? (
          <View style={styles.center}>
            <EmptyState message={state.message} />
            <Button
              title="Try again"
              variant="secondary"
              size="small"
              onPress={() => {
                setState({ kind: 'loading' });
                load();
              }}
            />
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={keyExtractor}
            renderItem={renderRow}
            refreshing={false}
            onRefresh={load}
            ListEmptyComponent={<EmptyState message="All your recent visits have signed notes." />}
            contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  content: {
    gap: Spacing.three,
    padding: Spacing.three,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three + Spacing.one,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.85,
  },
  body: {
    flex: 1,
    gap: Spacing.half,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 600,
  },
  line: {
    fontSize: 14,
    lineHeight: 20,
  },
});
