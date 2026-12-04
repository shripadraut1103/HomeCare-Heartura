import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import {
  OptionListSheet,
  type OptionListSheetData,
  type SheetOption,
} from '@/components/sheet/OptionListSheet';
import { ThemedText } from '@/components/ThemedText';
import { Button } from '@/components/ui/Button';
import { FloatingActionButton } from '@/components/ui/FloatingActionButton';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Select } from '@/components/ui/Select';
import { StepProgress } from '@/components/ui/StepProgress';
import { Spacing } from '@/constants/Theme';
import { AmendmentSheet } from '@/domain/notes/components/editor/AmendmentSheet';
import {
  AmendmentsCard,
  EvvCard,
  NoteBanner,
  NoteSectionView,
} from '@/domain/notes/components/editor/NoteParts';
import { LookupSheet, type LookupItem } from '@/domain/notes/components/fields/LookupSheet';
import { NoteEditorLayout, NoteNotFound } from '@/domain/notes/components/NoteEditorLayout';
import { NotePatientCard } from '@/domain/notes/components/NotePatientCard';
import { formatIsoDate, formatTimeText } from '@/domain/notes/formatAnswer';
import { useNoteEditor, type NoteEditor } from '@/domain/notes/hooks/useNoteEditor';
import type { ApiAssessment, ApiNoteComponent } from '@/domain/notes/interfaces/AssessmentApi';
import { firstBillingField, missingRequired, unitsFor } from '@/domain/notes/noteAnswers';
import { VisitTimeCard } from '@/domain/notes/components/editor/VisitTimeCard';
import { COPY_ALLOWED_TYPES, copiedFields, timeMismatch } from '@/domain/notes/noteChecks';
import AssessmentService from '@/domain/notes/store/services/AssessmentServices';
import { fetchComponentLibraryAction } from '@/domain/notes/store/async-actions/AssessmentAsyncActions';
import { ROW_ACCENTS } from '@/domain/patients/components/ExpandableRow';
import { openIsp } from '@/domain/patients/openIsp';
import { useTheme } from '@/hooks/useTheme';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { useAppDispatch } from '@/store/hooks';
import { confirm } from '@/utils/confirm';
import { formatRelativeDay, formatTime, parseIsoDate } from '@/utils/dateFormat';

const MAX_LISTED = 8;

const INTAKE_STEPS = ['Evaluation', 'Care plan', 'Daily note'] as const;
const INTAKE_STEP: Partial<Record<ApiAssessment['note_type'], number>> = {
  evaluation: 0,
  care_plan: 1,
};

const DOC_ICON = { ios: 'doc', android: 'description' } as const;

const option = (key: string, label: string): SheetOption => ({
  key,
  label,
  icon: DOC_ICON,
  color: 'toneBlueFg',
  background: 'toneBlueBg',
});

function saveLine(editor: NoteEditor) {
  switch (editor.status) {
    case 'saving':
      return 'Saving…';
    case 'error':
      return 'Not saved';
    case 'offline':
      return 'Offline · will sync';
    case 'conflict':
      return 'Changed elsewhere';
    default:
      return editor.savedAt ? `Saved · ${formatTime(editor.savedAt)}` : undefined;
  }
}

export default function NoteScreen() {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { id } = useLocalSearchParams<{ id: string }>();
  const editor = useNoteEditor(id);
  const { note } = editor;
  const optionsSheet = useRef<BottomSheetModal<OptionListSheetData>>(null);
  const librarySheet = useRef<BottomSheetModal>(null);
  const amendmentSheet = useRef<BottomSheetModal>(null);
  const [visitUnits, setVisitUnits] = useState(() => unitsFor(note?.visit?.duration_min ?? 0));
  const lockBilling = note?.visit?.provider.role === 'dsp';
  const { followUnits: applyUnits } = editor;
  const followUnits = useCallback(
    (units: number) => {
      setVisitUnits(units);
      applyUnits(units, lockBilling);
    },
    [applyUnits, lockBilling]
  );

  const searchLibrary = useCallback(
    async (search: string): Promise<LookupItem[] | null> => {
      if (!id) return null;
      const result = await dispatch(fetchComponentLibraryAction({ id, search }));
      const payload = fetchComponentLibraryAction.fulfilled.match(result) ? result.payload : null;
      if (!payload || 'error' in payload) return null;
      return payload.data.results.map((item) => ({
        id: item.id,
        label: item.name,
        detail: [item.category, `${item.field_count} fields`, item.description]
          .filter(Boolean)
          .join(' · '),
      }));
    },
    [dispatch, id]
  );

  if (!note || !editor.loaded) {
    if (editor.error && !editor.loading) {
      return note ? (
        <View style={styles.loading}>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {editor.error}
          </ThemedText>
          <Button
            title="Try again"
            variant="secondary"
            size="small"
            onPress={() => void editor.reload()}
          />
        </View>
      ) : (
        <NoteNotFound title="Note" />
      );
    }
    return (
      <View style={styles.loading}>
        <ActivityIndicator />
      </View>
    );
  }

  const draft = note.status !== 'signed';
  const busy = editor.busy !== null;
  const patient = note.patient_summary;
  const visitDay = parseIsoDate(note.visit_date);
  const step = INTAKE_STEP[note.note_type];
  const canContinue = Boolean(note.next && note.appointment);
  const templates = [
    { value: note.template, label: note.template_name },
    ...note.template_options
      .filter((template) => template.id !== note.template)
      .map((template) => ({ value: template.id, label: template.name })),
  ];
  const switchKind =
    note.note_type === 'progress_note'
      ? { to: 'discharge_summary' as const, label: 'Switch to discharge summary' }
      : note.note_type === 'discharge_summary'
        ? { to: 'progress_note' as const, label: 'Switch to progress note' }
        : null;
  const menu: SheetOption[] = draft
    ? [
        ...(note.can_edit_components ? [option('add-section', 'Add section')] : []),
        ...(switchKind ? [option('kind', switchKind.label)] : []),
        ...(note.note_type === 'daily_note' ? [option('incident', 'Report an incident')] : []),
      ]
    : [];
  const noteName = note.note_type_label.toLowerCase();
  const canCopy = COPY_ALLOWED_TYPES.has(note.note_type);
  const isDsp = lockBilling;
  const billingField = firstBillingField(note.components);

  const copiedFromPrevious = async () => {
    if (note.note_type !== 'daily_note' || !note.previous) return [];
    const previous = await AssessmentService.getAssessment(note.previous.id);
    if ('error' in previous) return [];
    return copiedFields(note.components, editor.answers, previous.data);
  };

  const copiedMessage = (fields: string[]) =>
    `${fields
      .slice(0, MAX_LISTED)
      .map((line) => `• ${line}`)
      .join('\n')}\n\nThis text matches your note of ${formatIsoDate(
      note.previous?.visit_date ?? ''
    )}. Write what happened at this visit.`;

  const toast = (message: string) => dispatch(setToastMessage({ message }));

  const pickTemplate = async (templateId: string) => {
    if (templateId === note.template) return;
    const template = templates.find((item) => item.value === templateId);
    const ok = await confirm({
      title: `Change to “${template?.label ?? 'this template'}”?`,
      message:
        'Answers stay only for sections both templates share. Answers in other sections are deleted for good.',
      confirmLabel: 'Change template',
      destructive: true,
    });
    if (ok) await editor.changeTemplate(templateId);
  };

  const copyPrevious = async () => {
    if (!note.previous) {
      toast(`There’s no earlier signed ${noteName} to copy from.`);
      return;
    }
    const ok = await confirm({
      title: `Copy from the previous ${noteName}?`,
      message: `Answers in sections both notes share are replaced with the signed note of ${formatIsoDate(
        note.previous.visit_date
      )}. Signatures aren’t copied.`,
      confirmLabel: 'Copy',
      destructive: true,
    });
    if (ok) await editor.copyPrevious();
  };

  const pick = async (key: string) => {
    switch (key) {
      case 'add-section':
        librarySheet.current?.present();
        return;
      case 'kind': {
        if (!switchKind) return;
        const ok = await confirm({
          title: `${switchKind.label}?`,
          message:
            'The note takes that type’s template. Answers stay only for sections both templates share; the rest are deleted.',
          confirmLabel: 'Switch',
          destructive: true,
        });
        if (ok) await editor.changeKind(switchKind.to);
        return;
      }
      case 'incident':
        router.push({ pathname: '/add-incident', params: { patientId: note.patient } });
        return;
    }
  };

  const openMenu = () => {
    if (menu.length === 1 && menu[0].key === 'add-section') {
      librarySheet.current?.present();
      return;
    }
    optionsSheet.current?.present({ title: `Add to ${noteName}`, options: menu });
  };

  const removeSection = async (component: ApiNoteComponent) => {
    const ok = await confirm({
      title: `Remove “${component.name}”?`,
      message: 'Its answers are deleted. You can add the section back later, empty.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (ok) await editor.removeComponent(component.id);
  };

  const goToNext = () => {
    if (!note.next) return;
    if (note.next.assessment) {
      router.replace({ pathname: '/note/[id]', params: { id: note.next.assessment } });
    } else if (note.appointment) {
      router.replace({
        pathname: '/start-note',
        params: { appointment: note.appointment, noteType: note.next.note_type },
      });
    }
  };

  const saveDraft = async () => {
    const copied = await copiedFromPrevious();
    if (
      copied.length &&
      !(await confirm({
        title: 'Some text was copied',
        message: copiedMessage(copied),
        confirmLabel: 'Save anyway',
        cancelLabel: 'Edit note',
      }))
    ) {
      return;
    }
    if (!(await editor.flush())) return;
    toast(`${note.note_type_label} saved as draft`);
    if (canContinue) goToNext();
    else router.back();
  };

  const sign = async () => {
    const copied = await copiedFromPrevious();
    if (copied.length) {
      Alert.alert('Copied text can’t be signed', copiedMessage(copied));
      return;
    }
    const time = timeMismatch(note);
    if (time) {
      Alert.alert(
        'Times don’t match',
        `You clocked ${time.documented} min, but the visit bills ${time.billed} min. The documented time must match the billed time before signing. Ask the office to fix the visit length.`
      );
      return;
    }
    const missing = missingRequired(note.components, editor.answers).map(
      (item) => `${item.section}: ${item.label}`
    );
    if (note.evv && !note.evv.clock_in) missing.unshift('EVV: not clocked in');
    else if (note.evv && !note.evv.clock_out) missing.unshift('EVV: not clocked out');
    const listed = missing.slice(0, MAX_LISTED).map((line) => `• ${line}`);
    if (missing.length > MAX_LISTED) listed.push(`• and ${missing.length - MAX_LISTED} more`);
    const ok = await confirm({
      title: missing.length ? 'Some things are still empty' : `Sign this ${noteName}?`,
      message: missing.length
        ? `${listed.join('\n')}\n\nYou can still sign. The note is locked after signing${
            note.evv ? ', and EVV can’t be recorded any more' : ''
          }.`
        : 'The note is locked after signing. You can add amendments later.',
      confirmLabel: missing.length ? 'Sign anyway' : 'Sign',
    });
    if (ok) await editor.sign();
  };

  const blocked = busy || editor.status === 'conflict';

  const footer = draft ? (
    <View style={styles.actions}>
      <Button
        title={
          canContinue && note.next
            ? `Save as draft & continue to ${note.next.label.toLowerCase()}`
            : 'Save as draft'
        }
        variant="secondary"
        disabled={blocked}
        onPress={() => void saveDraft()}
      />
      <Button
        title="Complete & sign"
        loading={editor.busy === 'sign'}
        disabled={blocked}
        onPress={() => void sign()}
        icon={
          <Icon
            name={{ ios: 'signature', android: 'signature' }}
            size={20}
            color={theme.onPrimary}
          />
        }
      />
    </View>
  ) : canContinue && note.next ? (
    <Button title={`Continue to ${note.next.label.toLowerCase()}`} onPress={goToNext} />
  ) : (
    <Button title="Done" variant="secondary" onPress={() => router.back()} />
  );

  return (
    <NoteEditorLayout
      title={note.note_type_label}
      subtitle={[patient.name, note.start_time ? formatTimeText(note.start_time).toUpperCase() : '']
        .filter(Boolean)
        .join(' · ')}
      top={
        step !== undefined ? (
          <StepProgress
            steps={INTAKE_STEPS}
            current={step}
            selectable={canContinue && draft && !blocked ? [step + 1] : []}
            onSelect={() => void saveDraft()}
          />
        ) : null
      }
      banner={
        <>
          <NotePatientCard
            patientName={patient.name}
            details={[
              note.service_code.toUpperCase(),
              formatRelativeDay(visitDay),
              patient.dob ? `DOB ${formatIsoDate(patient.dob)}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
            meta={
              draft
                ? saveLine(editor)
                : `Signed${note.signed_by ? ` by ${note.signed_by.name}` : ''}`
            }
            avatarColor="tonePurpleFg"
            avatarBackground="tonePurpleBg"
            trailing={
              <Button
                title="ISP"
                variant="secondary"
                size="small"
                color="primary"
                accessibilityLabel="Individual service plan"
                onPress={() => openIsp(note.patient, patient.name)}
                icon={<Icon name={DOC_ICON} size={18} color={theme.primary} />}
              />
            }
          />
          {!draft ? (
            <NoteBanner tone="info">
              Signed — this note can’t be changed. Add an amendment instead.
            </NoteBanner>
          ) : editor.status === 'conflict' ? (
            <NoteBanner tone="warning">
              This note was changed somewhere else. Reload to continue.
            </NoteBanner>
          ) : busy && editor.busy !== 'sign' && !editor.busy?.startsWith('clock') ? (
            <NoteBanner tone="info">Updating the note…</NoteBanner>
          ) : null}
        </>
      }
      floating={
        menu.length > 0 && !blocked ? (
          <FloatingActionButton accessibilityLabel={`Add to ${noteName}`} onPress={openMenu} />
        ) : undefined
      }
      footer={footer}
      overlay={
        <>
          <OptionListSheet ref={optionsSheet} onPick={(key) => void pick(key)} />
          <LookupSheet
            ref={librarySheet}
            title="Add section"
            placeholder="Search sections"
            search={searchLibrary}
            selectedIds={note.components.map((component) => component.id)}
            onPick={(item) => void editor.addComponent(item.id)}
          />
          <AmendmentSheet ref={amendmentSheet} onSubmit={editor.addAmendment} />
        </>
      }>
      {draft ? (
        <View style={styles.templateRow}>
          <View style={styles.flex}>
            <Select
              label="Template"
              options={templates}
              value={note.template}
              disabled={blocked || templates.length < 2}
              onChange={(value) => void pickTemplate(value)}
            />
          </View>
          {canCopy ? (
            <IconButton
              icon={{ ios: 'doc.on.doc', android: 'content_copy' }}
              accessibilityLabel={`Copy from a previous ${noteName}`}
              onPress={() => (blocked ? undefined : void copyPrevious())}
            />
          ) : null}
        </View>
      ) : null}
      {note.visit ? (
        <VisitTimeCard
          key={`${note.visit.start_time}-${note.visit.duration_min}`}
          note={note}
          editable={draft && Boolean(note.appointment) && !blocked}
          onUnits={followUnits}
          onSaved={() => void editor.reload()}
        />
      ) : null}
      <EvvCard note={note} editor={editor} />
      {note.components.length === 0 ? (
        <ThemedText themeColor="textSecondary" style={[styles.center, styles.empty]}>
          This note has no sections yet.
        </ThemedText>
      ) : null}
      <View style={styles.sections}>
        {[...note.components]
          .sort((a, b) => a.position - b.position)
          .map((component, index) => (
            <NoteSectionView
              key={component.id}
              component={component}
              accent={ROW_ACCENTS[index % ROW_ACCENTS.length]}
              editor={editor}
              record={note.record}
              serviceCode={note.service_code}
              billing={
                billingField && billingField.componentId === component.id
                  ? { key: billingField.key, units: visitUnits, locked: isDsp }
                  : null
              }
              canRemove={draft && note.can_edit_components && !blocked}
              onRemove={(item) => void removeSection(item)}
            />
          ))}
      </View>
      <AmendmentsCard
        note={note}
        onAdd={!draft && note.can_amend ? () => amendmentSheet.current?.present() : null}
      />
    </NoteEditorLayout>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  center: {
    textAlign: 'center',
  },
  empty: {
    paddingVertical: Spacing.four,
  },
  actions: {
    gap: Spacing.three - Spacing.one,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.three - Spacing.one,
  },
  flex: {
    flex: 1,
  },
  sections: {
    gap: Spacing.three,
  },
});
