import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Pdf from 'react-native-pdf';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/Pill';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Spacing } from '@/constants/Theme';
import { IspListSheet, type IspListSheetData } from '@/domain/patients/components/IspListSheet';
import { useIspDocuments, useIspFileUrl } from '@/domain/patients/hooks/useIsp';
import { toDocument } from '@/domain/patients/patientChartMapper';
import { useTheme } from '@/hooks/useTheme';

const PDF_FAILED = 'Couldn’t show this ISP.';

export default function IspScreen() {
  const theme = useTheme();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const list = useIspDocuments(id);
  const documents = useMemo(() => (list.data ?? []).map(toDocument), [list.data]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const selected = documents.find((document) => document.id === pickedId) ?? documents[0];
  const file = useIspFileUrl(id, selected?.id);
  const [pdfError, setPdfError] = useState(false);
  const listSheet = useRef<BottomSheetModal<IspListSheetData>>(null);

  const isCurrent = selected?.id === documents[0]?.id;
  const dateOf = (document: (typeof documents)[number]) => document.documentDate || document.date;

  const showList = () =>
    listSheet.current?.present({
      selectedId: selected?.id ?? null,
      options: documents.map((document, index) => ({
        value: document.id,
        label: `${document.title} · ${dateOf(document)}${index === 0 ? ' (current)' : ''}`,
      })),
    });

  const pick = (documentId: string) => {
    setPdfError(false);
    setPickedId(documentId);
  };

  const retry = () => {
    setPdfError(false);
    if (list.error) list.retry();
    else file.retry();
  };

  const error = list.error ?? file.error ?? (pdfError ? PDF_FAILED : null);
  const loading = list.loading || (selected !== undefined && file.loading);

  return (
    <ThemedView type="backgroundScreen" style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <ScreenHeader title="ISP" subtitle={name} />

        {selected ? (
          <View style={[styles.bar, { borderBottomColor: theme.border }]}>
            <View style={styles.details}>
              <Pill
                label={isCurrent ? 'Current' : 'Older'}
                dot
                color={isCurrent ? 'success' : 'textSecondary'}
                backgroundColor={isCurrent ? 'successMuted' : 'surfaceMuted'}
              />
              <ThemedText numberOfLines={1} style={styles.title}>
                {selected.title}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.date}>
                {dateOf(selected)}
              </ThemedText>
            </View>
            {documents.length > 1 ? (
              <Button
                title={`Older ISPs (${documents.length - 1})`}
                variant="secondary"
                size="small"
                onPress={showList}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.container}>
          {error ? (
            <View style={styles.center}>
              <ThemedText themeColor="textSecondary" style={styles.message}>
                {error}
              </ThemedText>
              <Button title="Try again" variant="secondary" onPress={retry} />
            </View>
          ) : loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={theme.primary} />
            </View>
          ) : !selected ? (
            <View style={styles.center}>
              <ThemedText themeColor="textSecondary" style={styles.message}>
                No ISP on file{name ? ` for ${name}` : ''}.
              </ThemedText>
            </View>
          ) : file.data ? (
            <Pdf
              key={selected.id}
              source={{ uri: file.data, cache: false }}
              trustAllCerts={false}
              style={[styles.pdf, { backgroundColor: theme.surfaceMuted }]}
              renderActivityIndicator={() => <ActivityIndicator color={theme.primary} />}
              onError={() => setPdfError(true)}
            />
          ) : null}
        </View>
      </SafeAreaView>
      <IspListSheet ref={listSheet} onPick={pick} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  details: {
    flex: 1,
    gap: Spacing.one,
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 600,
  },
  date: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 400,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  message: {
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 22,
  },
  pdf: {
    flex: 1,
  },
});
