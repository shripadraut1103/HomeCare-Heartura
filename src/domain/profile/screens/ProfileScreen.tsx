import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarSpace } from '@/components/AppTabs';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Button } from '@/components/ui/Button';
import { DetailRow, detailValueTextStyle } from '@/components/ui/DetailRow';
import { Icon } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Radius, Spacing } from '@/constants/Theme';
import { logoutAction } from '@/domain/auth/store/async-actions/AuthAsyncActions';
import { ChangePasswordSheet } from '@/domain/profile/components/ChangePasswordSheet';
import { MenuRow } from '@/domain/profile/components/MenuRow';
import { ProfileCard } from '@/domain/profile/components/ProfileCard';
import { ProfileHeader } from '@/domain/profile/components/ProfileHeader';
import {
  ProfileSignatureSheet,
  type ProfileSignatureSheetData,
} from '@/domain/profile/components/ProfileSignatureSheet';
import { ProfileSummaryCard } from '@/domain/profile/components/ProfileSummaryCard';
import { useProfile, useProfileLoader } from '@/domain/profile/hooks/useProfile';
import { licenseExpiry } from '@/domain/profile/licenseExpiry';
import { useRequestCount, useRequestCountsLoader } from '@/domain/requests/hooks/useRequests';
import { useTheme } from '@/hooks/useTheme';
import { useAppDispatch } from '@/store/hooks';
import { formatNumericDate, parseIsoDate } from '@/utils/dateFormat';
import { confirm } from '@/utils/confirm';
import { callPhone, sendEmail } from '@/utils/linking';

const CONTENT_MAX_WIDTH = 720;

const formatIsoDate = (value: string) => formatNumericDate(parseIsoDate(value));

export default function ProfileScreen() {
  const dispatch = useAppDispatch();
  const tabBarSpace = useTabBarSpace();
  const profile = useProfile();
  const loader = useProfileLoader();
  const { reload } = loader;
  const { contact, license, agency, signature } = profile;
  const theme = useTheme();
  const expiry = licenseExpiry(license.expiresOn || undefined);
  const signatureSheet = useRef<BottomSheetModal<ProfileSignatureSheetData>>(null);

  const loadCounts = useRequestCountsLoader();
  useFocusEffect(
    useCallback(() => {
      reload();
      loadCounts();
    }, [reload, loadCounts])
  );
  const waitingRequests = useRequestCount('waiting');
  const changePasswordSheet = useRef<BottomSheetModal>(null);

  const editProfile = () => router.push('/edit-profile');
  const openSettings = () => router.push('/profile/settings');
  const signOut = async () => {
    const confirmed = await confirm({
      title: 'Sign out?',
      confirmLabel: 'Sign out',
      destructive: true,
    });
    if (confirmed) void dispatch(logoutAction());
  };
  // Patient requests lives in the Home stack; the anchor keeps Home underneath for Back.
  const openRequests = () => router.push('/patient-requests', { withAnchor: true });

  return (
    <ThemedView type="backgroundScreen" style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <View style={styles.header}>
          <ProfileHeader onEditPress={editProfile} onSettingsPress={openSettings} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
          showsVerticalScrollIndicator={false}>
          {loader.error && !loader.loaded ? (
            <View style={styles.retry}>
              <ThemedText themeColor="error">{loader.error}</ThemedText>
              <Button title="Try again" variant="secondary" size="small" onPress={loader.reload} />
            </View>
          ) : null}
          <ProfileSummaryCard profile={profile} />
          {expiry ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.licenseBanner,
                {
                  backgroundColor: expiry.kind === 'expired' ? theme.toneRedBg : theme.toneAmberBg,
                },
              ]}>
              <Icon
                name={{ ios: 'exclamationmark.triangle', android: 'warning' }}
                size={20}
                color={expiry.kind === 'expired' ? theme.toneRedFg : theme.toneAmberFg}
              />
              <ThemedText
                themeColor={expiry.kind === 'expired' ? 'toneRedFg' : 'toneAmberFg'}
                style={styles.licenseText}>
                {expiry.kind === 'expired'
                  ? `Your license expired on ${formatIsoDate(license.expiresOn)}. Upload the renewal in the web portal.`
                  : `Your license expires ${expiry.days === 0 ? 'today' : `in ${expiry.days} ${expiry.days === 1 ? 'day' : 'days'}`} (${formatIsoDate(license.expiresOn)}). Upload the renewal in the web portal.`}
              </ThemedText>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title="Professional" />
            <ProfileCard padded>
              <DetailRow label="Discipline">
                {`${profile.discipline.code} · ${profile.discipline.label}`}
              </DetailRow>
              {profile.credentials ? (
                <DetailRow label="Credentials">{profile.credentials}</DetailRow>
              ) : null}
              <DetailRow label="NPI">{profile.npi || '—'}</DetailRow>
              {profile.medicaidNumber ? (
                <DetailRow label="Medicaid #">{profile.medicaidNumber}</DetailRow>
              ) : null}
              <DetailRow label="License">
                <ThemedText style={detailValueTextStyle}>
                  {[license.state, license.number].filter(Boolean).join(' ') || '—'}
                </ThemedText>
                {license.expiresOn ? (
                  <ThemedText themeColor="textSecondary" style={detailValueTextStyle}>
                    Expires {formatIsoDate(license.expiresOn)}
                  </ThemedText>
                ) : null}
              </DetailRow>
              <DetailRow label="Supervisor" isLast={!profile.agencyStartDate}>
                {profile.supervisor ?? 'None · independent therapist'}
              </DetailRow>
              {profile.agencyStartDate ? (
                <DetailRow label="With agency" isLast>
                  {`Since ${formatIsoDate(profile.agencyStartDate)}`}
                </DetailRow>
              ) : null}
            </ProfileCard>
          </View>

          <View style={styles.section}>
            <SectionHeader title="Contact" actionLabel="Edit" onActionPress={editProfile} />
            <ProfileCard padded>
              <DetailRow label="Phone">
                <ContactLink
                  value={contact.phone}
                  hint="Calls this number"
                  onPress={() => callPhone(contact.phone)}
                />
              </DetailRow>
              <DetailRow label="Email">
                <ContactLink
                  value={contact.email}
                  hint="Opens your email app"
                  onPress={() => sendEmail(contact.email)}
                />
              </DetailRow>
              <DetailRow label="Home address" isLast>
                <ThemedText style={detailValueTextStyle}>{contact.homeAddress || '—'}</ThemedText>
                <ThemedText themeColor="textSecondary" style={detailValueTextStyle}>
                  Used for offering you patients nearby
                </ThemedText>
              </DetailRow>
            </ProfileCard>
          </View>

          {signature ? (
            <View style={styles.section}>
              <SectionHeader
                title="Signature"
                actionLabel={
                  signature.changesLeft > 0 ? (signature.image ? 'Update' : 'Add') : undefined
                }
                onActionPress={() =>
                  signatureSheet.current?.present({
                    changesLeft: signature.changesLeft,
                    changesMax: signature.changesMax,
                  })
                }
              />
              <ProfileCard padded>
                {signature.image ? (
                  <Image
                    source={{ uri: signature.image }}
                    style={styles.signature}
                    contentFit="contain"
                    accessibilityLabel="Your saved signature"
                  />
                ) : (
                  <ThemedText themeColor="textSecondary">No signature on file</ThemedText>
                )}
                <ThemedText themeColor="textSecondary" style={styles.signatureNote}>
                  {signature.changesLeft > 0
                    ? `${signature.changesLeft} of ${signature.changesMax} changes left`
                    : 'No changes left · ask the office to reset your signature'}
                </ThemedText>
              </ProfileCard>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title="My work" />
            <ProfileCard>
              <MenuRow
                icon={{ ios: 'person', android: 'person' }}
                tone="blue"
                title="Patient requests"
                subtitle={`${waitingRequests} waiting for you`}
                onPress={openRequests}
              />
              <MenuRow
                icon={{ ios: 'clock', android: 'schedule' }}
                tone="amber"
                title="My logs"
                subtitle="Activity and visit / time log"
                onPress={() => router.push('/profile/logs')}
              />
            </ProfileCard>
          </View>

          <View style={styles.section}>
            <SectionHeader title="Agency" />
            <ProfileCard>
              <MenuRow
                icon={{ ios: 'square.grid.2x2', android: 'grid_view' }}
                tone="blue"
                title={agency.name}
                subtitle={agency.officePhone ? `Office ${agency.officePhone}` : undefined}
                chevron={false}
                divider
                onPress={agency.officePhone ? () => callPhone(agency.officePhone) : undefined}
              />
              <MenuRow
                icon={{ ios: 'lock', android: 'lock' }}
                tone="amber"
                title="Change password"
                subtitle="Current, then the new one twice"
                onPress={() => changePasswordSheet.current?.present()}
              />
              <MenuRow
                icon={{ ios: 'gearshape', android: 'settings' }}
                tone="teal"
                title="Settings"
                subtitle="Availability, notifications, mileage"
                onPress={openSettings}
              />
              <MenuRow
                icon={{
                  ios: 'rectangle.portrait.and.arrow.right',
                  android: 'logout',
                }}
                tone="purple"
                title="Sign out"
                titleColor="toneRedFg"
                chevron={false}
                onPress={signOut}
              />
            </ProfileCard>
          </View>
        </ScrollView>
      </SafeAreaView>
      <ChangePasswordSheet ref={changePasswordSheet} />
      <ProfileSignatureSheet ref={signatureSheet} />
    </ThemedView>
  );
}

type ContactLinkProps = {
  value: string;
  hint: string;
  onPress: () => void;
};

function ContactLink({ value, hint, onPress }: ContactLinkProps) {
  return (
    <Pressable accessibilityRole="link" accessibilityHint={hint} onPress={onPress}>
      <ThemedText themeColor="primary" style={[detailValueTextStyle, styles.link]}>
        {value}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  licenseBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
  },
  licenseText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: 600,
  },
  container: {
    flex: 1,
  },
  header: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  section: {
    gap: Spacing.three - Spacing.one,
  },
  link: {
    textDecorationLine: 'underline',
  },
  retry: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  signature: {
    height: 96,
    borderRadius: Radius.medium,
    backgroundColor: '#ffffff',
  },
  signatureNote: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: Spacing.two,
  },
});
