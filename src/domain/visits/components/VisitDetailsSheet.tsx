import {
  BottomSheetScrollView,
  useBottomSheetModal,
  type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import { router } from 'expo-router';
import { useRef, useState, type Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBottomSheet } from '@/components/sheet/AppBottomSheet';
import { SheetHeader } from '@/components/sheet/SheetHeader';
import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { DetailRow, detailValueTextStyle } from '@/components/ui/DetailRow';
import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { Spacing } from '@/constants/Theme';
import {
  ChangeStatusSheet,
  type ChangeStatusSheetData,
} from '@/domain/visits/components/ChangeStatusSheet';
import {
  RescheduleSheet,
  type RescheduleSheetData,
} from '@/domain/visits/components/RescheduleSheet';
import { unitsLines } from '@/domain/visits/appointmentMapper';
import { useVisitExtras } from '@/domain/visits/hooks/useVisitExtras';
import { useVisit } from '@/domain/visits/hooks/useVisits';
import type { ApiVisitHistoryEntry } from '@/domain/visits/interfaces/AppointmentApi';
import type { Visit } from '@/domain/visits/interfaces/VisitInterfaces';
import {
  deleteVisitAction,
  fetchVisitAction,
} from '@/domain/visits/store/async-actions/VisitAsyncActions';
import { VISIT_STATUS } from '@/domain/visits/visitStatus';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { useTheme } from '@/hooks/useTheme';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch } from '@/store/hooks';
import { confirm } from '@/utils/confirm';
import { formatRelativeDay, formatTime } from '@/utils/dateFormat';
import { haptics } from '@/utils/haptics';
import { callPhone, openDirections, openInMaps } from '@/utils/linking';

const SNAP_POINTS = ['92%'];

export type VisitDetailsSheetData = { visitId: string };

export function VisitDetailsSheet({ ref }: { ref: Ref<BottomSheetModal<VisitDetailsSheetData>> }) {
  const changeStatusSheet = useRef<BottomSheetModal<ChangeStatusSheetData>>(null);
  const rescheduleSheet = useRef<BottomSheetModal<RescheduleSheetData>>(null);
  const changeStatus = (visit: Visit) =>
    changeStatusSheet.current?.present({
      visitId: visit.id,
      status: visit.status,
      version: visit.version,
    });
  const reschedule = (visit: Visit) => rescheduleSheet.current?.present({ visitId: visit.id });

  return (
    <>
      <AppBottomSheet<VisitDetailsSheetData>
        ref={ref}
        snapPoints={SNAP_POINTS}
        enableDynamicSizing={false}>
        {/* The sheet calls this as a plain function, so render the content as its own component. */}
        {({ data }) => (
          <VisitDetailsContent
            visitId={data?.visitId}
            onChangeStatus={changeStatus}
            onReschedule={reschedule}
          />
        )}
      </AppBottomSheet>
      <ChangeStatusSheet ref={changeStatusSheet} />
      <RescheduleSheet ref={rescheduleSheet} />
    </>
  );
}

type VisitDetailsContentProps = {
  visitId: string | undefined;
  onChangeStatus: (visit: Visit) => void;
  onReschedule: (visit: Visit) => void;
};

function VisitDetailsContent({ visitId, onChangeStatus, onReschedule }: VisitDetailsContentProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { dismiss } = useBottomSheetModal();
  const dispatch = useAppDispatch();
  const visit = useVisit(visitId);
  const extras = useVisitExtras(visit?.id, visit?.version);
  const [deleting, setDeleting] = useState(false);

  if (!visit) return null;

  const status = VISIT_STATUS[visit.status];
  const canMove = visit.status === 'scheduled' && Boolean(visit.booking && visit.version);
  const canDelete = Boolean(visit.version) && !visit.hasSignedNote;
  const next = visit.nextStep;
  const startLabel =
    next?.label ??
    `${visit.status === 'scheduled' ? 'Start' : 'Continue'} ${visit.visitType.toLowerCase()}`;

  const openNote = () => {
    dismiss();
    if (next?.assessmentId) {
      router.push({ pathname: '/note/[id]', params: { id: next.assessmentId } });
      return;
    }
    router.push({
      pathname: '/start-note',
      params: next ? { appointment: visit.id, noteType: next.noteType } : { appointment: visit.id },
    });
  };

  const remove = async () => {
    if (!visit.version || deleting) return;
    const ok = await confirm({
      title: 'Delete this visit?',
      message: 'It is removed from the schedule but kept in the patient’s history.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    const result = await dispatch(deleteVisitAction({ visitId: visit.id, version: visit.version }));
    setDeleting(false);
    const payload = deleteVisitAction.fulfilled.match(result) ? result.payload : null;
    if (payload && !('error' in payload)) {
      haptics.success();
      dismiss();
      dispatch(setToastMessage({ message: 'Visit deleted' }));
      return;
    }
    haptics.error();
    if (payload?.code === 'EDIT_CONFLICT') void dispatch(fetchVisitAction({ visitId: visit.id }));
    dispatch(
      setToastMessage({
        message: payload?.error ?? 'Couldn’t delete the visit. Try again.',
        type: 'error',
      })
    );
  };

  const edit = () => {
    dismiss();
    router.push({ pathname: '/schedule-appointment', params: { visitId: visit.id } });
  };

  return (
    <View style={styles.container}>
      <SheetHeader
        title={visit.patientName}
        titleSuffix={`(${visit.patientTag})`}
        onClose={() => dismiss()}
      />

      <BottomSheetScrollView contentContainerStyle={styles.body}>
        <View style={styles.statusRow}>
          <Pill
            label={status.label}
            color={status.color}
            backgroundColor={status.background}
            dot
            dotColor={status.dot}
          />
          <ThemedText themeColor="textSecondary" numberOfLines={1} style={styles.visitType}>
            {visit.visitType} · {visit.discipline}
          </ThemedText>
        </View>

        <DetailRow label="When">
          <WhenValue visit={visit} />
        </DetailRow>
        <DetailRow label="Provider">{visit.providerName}</DetailRow>
        <DetailRow label="Location">{visit.location}</DetailRow>
        <DetailRow label="Address">
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Open ${visit.address} in Maps`}
            onPress={() => void openInMaps(visit.address)}>
            <ThemedText themeColor="primary" style={detailValueTextStyle}>
              {visit.address}
            </ThemedText>
          </Pressable>
          {visit.travel ? (
            <Pressable
              accessibilityRole="link"
              accessibilityHint="Opens directions in your maps app"
              onPress={() => openDirections(visit.address)}
              style={styles.travel}>
              <Icon
                name={{ ios: 'car', android: 'directions_car' }}
                size={16}
                color={theme.primary}
              />
              <ThemedText themeColor="primary" style={styles.travelText}>
                {visit.travel.miles} mi from you · about {visit.travel.driveMinutes} min drive
              </ThemedText>
            </Pressable>
          ) : null}
        </DetailRow>
        <DetailRow label="Phone">
          <PhoneValue phone={visit.phone} />
        </DetailRow>
        {visit.guardian ? <DetailRow label="Guardian">{visit.guardian}</DetailRow> : null}
        <DetailRow label="Payer">{visit.payer}</DetailRow>
        <DetailRow label="Units">
          <ThemedText style={detailValueTextStyle}>{visit.units.summary}</ThemedText>
          {extras.units ? (
            unitsLines(extras.units).map((line) => (
              <ThemedText key={line} themeColor="textSecondary" style={detailValueTextStyle}>
                {line}
              </ThemedText>
            ))
          ) : visit.units.detail ? (
            <ThemedText themeColor="textSecondary" style={detailValueTextStyle}>
              {visit.units.detail}
            </ThemedText>
          ) : null}
        </DetailRow>
        {visit.notes ? <DetailRow label="Notes">{visit.notes}</DetailRow> : null}
        {visit.documents ? <DetailRow label="Documents">{visit.documents}</DetailRow> : null}
        <DetailRow label="Outcome" isLast={!extras.history?.length}>
          {visit.outcome ?? 'Hidden for your role'}
        </DetailRow>
        {extras.history?.length ? (
          <DetailRow label="History" isLast>
            {extras.history.map((entry, index) => (
              <HistoryEntry key={`${entry.at}-${index}`} entry={entry} />
            ))}
          </DetailRow>
        ) : null}

        <View style={styles.contactActions}>
          <Button
            title="Directions"
            variant="secondary"
            style={styles.flex}
            onPress={() => openDirections(visit.address)}
            icon={
              <Icon
                name={{ ios: 'mappin.and.ellipse', android: 'location_on' }}
                size={20}
                color={theme.text}
              />
            }
          />
          <Button
            title="Call"
            variant="secondary"
            style={styles.flex}
            onPress={() => callPhone(visit.phone)}
            icon={<Icon name={{ ios: 'phone', android: 'call' }} size={20} color={theme.text} />}
          />
        </View>
        {canMove ? (
          <View style={styles.moveActions}>
            <Button
              title="Reschedule"
              variant="secondary"
              style={styles.flex}
              onPress={() => onReschedule(visit)}
              icon={
                <Icon
                  name={{ ios: 'calendar.badge.clock', android: 'event_repeat' }}
                  size={20}
                  color={theme.text}
                />
              }
            />
            <Button
              title="Edit"
              variant="secondary"
              style={styles.flex}
              onPress={edit}
              icon={<Icon name={{ ios: 'pencil', android: 'edit' }} size={20} color={theme.text} />}
            />
          </View>
        ) : null}
        {canDelete ? (
          <Button
            title={deleting ? 'Deleting…' : 'Delete visit'}
            variant="link"
            color="error"
            disabled={deleting}
            style={styles.delete}
            onPress={() => void remove()}
            icon={<Icon name={{ ios: 'trash', android: 'delete' }} size={18} color={theme.error} />}
          />
        ) : null}
      </BottomSheetScrollView>

      <View
        style={[
          styles.footer,
          { borderTopColor: theme.border, paddingBottom: insets.bottom + Spacing.three },
        ]}>
        <Button
          title="Change status"
          variant="secondary"
          style={styles.flex}
          onPress={() => onChangeStatus(visit)}
        />
        {visit.status === 'cancelled' || visit.status === 'rescheduled' ? null : (
          <Button title={startLabel} style={styles.flex} onPress={openNote} />
        )}
      </View>
    </View>
  );
}

function WhenValue({ visit }: { visit: Visit }) {
  const start = new Date(visit.startsAt);
  const end = new Date(start.getTime() + visit.durationMinutes * 60_000);

  return (
    <>
      <ThemedText style={detailValueTextStyle}>{formatRelativeDay(start)}</ThemedText>
      <ThemedText style={detailValueTextStyle}>
        {formatTime(start)} – {formatTime(end)} · {visit.durationMinutes} min
      </ThemedText>
    </>
  );
}

function HistoryEntry({ entry }: { entry: ApiVisitHistoryEntry }) {
  const at = new Date(entry.at);
  const when = Number.isNaN(at.getTime()) ? '' : `${formatRelativeDay(at)}, ${formatTime(at)}`;
  return (
    <View style={styles.historyEntry}>
      <ThemedText style={detailValueTextStyle}>{entry.action}</ThemedText>
      {entry.detail ? (
        <ThemedText themeColor="textSecondary" style={detailValueTextStyle}>
          {entry.detail}
        </ThemedText>
      ) : null}
      <ThemedText themeColor="textSecondary" style={styles.historyMeta}>
        {[when, entry.by].filter(Boolean).join(' · ')}
      </ThemedText>
    </View>
  );
}

function PhoneValue({ phone }: { phone: string }) {
  const theme = useTheme();
  const { copied, copy } = useCopyToClipboard();
  const dispatch = useAppDispatch();

  return (
    <View style={styles.phone}>
      <Pressable
        accessibilityRole="link"
        accessibilityHint="Calls this number"
        onPress={() => callPhone(phone)}>
        <ThemedText themeColor="primary" style={[detailValueTextStyle, styles.phoneLink]}>
          {phone}
        </ThemedText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copied ? 'Copied' : 'Copy phone number'}
        hitSlop={8}
        onPress={() => {
          void copy(phone).then(() => dispatch(setToastMessage({ message: `Copied ${phone}` })));
        }}>
        <Icon
          name={
            copied
              ? { ios: 'checkmark', android: 'check' }
              : { ios: 'doc.on.doc', android: 'content_copy' }
          }
          size={20}
          color={copied ? theme.success : theme.textSecondary}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  body: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three - Spacing.one,
    paddingBottom: Spacing.two,
  },
  visitType: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 400,
  },
  travel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
  },
  travelText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: 600,
  },
  phone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  phoneLink: {
    textDecorationLine: 'underline',
  },
  contactActions: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingTop: Spacing.four,
  },
  moveActions: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingTop: Spacing.three,
  },
  delete: {
    alignSelf: 'center',
    marginTop: Spacing.three,
  },
  historyEntry: {
    gap: Spacing.half,
    paddingBottom: Spacing.two,
  },
  historyMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
});
