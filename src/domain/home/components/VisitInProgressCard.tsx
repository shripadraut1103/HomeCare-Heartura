import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { Radius, Spacing } from '@/constants/Theme';
import type { Visit } from '@/domain/visits/interfaces/VisitInterfaces';
import { useTheme } from '@/hooks/useTheme';
import { formatTime } from '@/utils/dateFormat';

type VisitInProgressCardProps = {
  visit: Visit;
  adHoc: boolean;
  onContinue: () => void;
};

export function VisitInProgressCard({ visit, adHoc, onContinue }: VisitInProgressCardProps) {
  const theme = useTheme();
  const start = new Date(visit.startsAt);
  const end = new Date(start.getTime() + visit.durationMinutes * 60_000);
  const service = visit.summary.split(' · ')[0];

  return (
    <View style={[styles.card, { backgroundColor: theme.toneBlueBg, borderColor: theme.primary }]}>
      <View style={styles.titleRow}>
        <View style={[styles.dot, { backgroundColor: theme.success }]} />
        <ThemedText themeColor="primary" style={styles.eyebrow}>
          VISIT IN PROGRESS
        </ThemedText>
        {adHoc ? (
          <Pill label="Ad hoc · on your schedule" color="primary" backgroundColor="background" />
        ) : null}
      </View>
      <View style={styles.row}>
        <Avatar name={visit.patientName} size={52} color="success" backgroundColor="successMuted" />
        <View style={styles.body}>
          <ThemedText style={styles.name} numberOfLines={1}>
            {visit.patientName}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.meta} numberOfLines={1}>
            {[service, visit.nextStep?.label].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>
        <Button
          title="Continue visit"
          size="small"
          onPress={onContinue}
          trailingIcon={
            <Icon
              name={{ ios: 'chevron.right', android: 'chevron_right' }}
              size={14}
              color={theme.onPrimary}
            />
          }
        />
      </View>
      <View style={styles.titleRow}>
        <Icon name={{ ios: 'clock', android: 'schedule' }} size={16} color={theme.primary} />
        <ThemedText themeColor="textSecondary" style={styles.meta}>
          Started {formatTime(start)} · ends {formatTime(end)}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eyebrow: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 700,
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  body: {
    flex: 1,
    gap: Spacing.half,
  },
  name: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 600,
  },
  meta: {
    fontSize: 14,
    lineHeight: 20,
  },
});
