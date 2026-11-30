import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/BrandLogo';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Button } from '@/components/ui/Button';
import { FormTextField } from '@/components/ui/FormTextField';
import { PasswordVisibilityToggle } from '@/components/ui/PasswordVisibilityToggle';
import { activeEnv, EnvConfig, SWITCHABLE_ENVS } from '@/config/EnvConfig';
import { Radius, Shadows, Spacing } from '@/constants/Theme';
import { EnvironmentSheet } from '@/domain/auth/components/EnvironmentSheet';
import {
  ForgotPasswordSheet,
  type ForgotPasswordSheetData,
} from '@/domain/auth/components/ForgotPasswordSheet';
import { useLoginForm } from '@/domain/auth/hooks/useLoginForm';
import { useTheme } from '@/hooks/useTheme';
import { useAppSelector } from '@/store/hooks';
import { APP_VERSION } from '@/utils/appVersion';

const FORM_MAX_WIDTH = 420;
const ENV_SWITCH_TAPS = 7;
const ENV_SWITCH_TAP_WINDOW_MS = 1500;

export default function LoginScreen() {
  const theme = useTheme();
  const canUnlock = useAppSelector(
    (state) => state.preferences.biometricUnlock && state.auth.refreshToken !== null
  );
  const forgotPasswordSheet = useRef<BottomSheetModal<ForgotPasswordSheetData>>(null);
  const { control, focusEmail, focusPassword, getEmail, submit, isSubmitting, serverError } =
    useLoginForm();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const environmentSheet = useRef<BottomSheetModal>(null);
  const logoTaps = useRef({ count: 0, last: 0 });
  const env = activeEnv(useAppSelector((state) => state.preferences.apiEnv));

  const onLogoPress = () => {
    if (!EnvConfig.canSwitchEnv) return;
    const now = Date.now();
    const taps = logoTaps.current;
    taps.count = now - taps.last < ENV_SWITCH_TAP_WINDOW_MS ? taps.count + 1 : 1;
    taps.last = now;
    if (taps.count < ENV_SWITCH_TAPS) return;
    taps.count = 0;
    environmentSheet.current?.present();
  };

  return (
    <ThemedView type="backgroundScreen" style={styles.container}>
      <SafeAreaView style={styles.container}>
        <KeyboardAwareScrollView
          bottomOffset={KEYBOARD_GAP}
          style={styles.container}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <ThemedView style={[styles.card, { borderColor: theme.border }]}>
            <Pressable style={styles.logo} onPress={onLogoPress}>
              <BrandLogo />
            </Pressable>

            <View style={styles.header}>
              <ThemedText accessibilityRole="header" style={styles.title}>
                Sign In
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.subtitle}>
                Use your work email to open the app.
              </ThemedText>
            </View>

            <View style={styles.form}>
              <FormTextField
                control={control}
                name="organization"
                label="Organization"
                placeholder="Organization name"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="organization"
                textContentType="organizationName"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={focusEmail}
              />
              <FormTextField
                control={control}
                name="email"
                label="Email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="username"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={focusPassword}
              />
              <FormTextField
                control={control}
                name="password"
                label="Password"
                secureTextEntry={!passwordVisible}
                autoCorrect={false}
                accessory={
                  <PasswordVisibilityToggle
                    label="Password"
                    visible={passwordVisible}
                    onToggle={() => setPasswordVisible((current) => !current)}
                  />
                }
                autoCapitalize="none"
                autoComplete="password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
              />
              <Button
                variant="link"
                size="small"
                title="Forgot password?"
                style={styles.forgotPassword}
                onPress={() => forgotPasswordSheet.current?.present({ email: getEmail() })}
              />
            </View>

            {serverError ? (
              <ThemedText
                type="small"
                themeColor="error"
                accessibilityRole="alert"
                style={styles.serverError}>
                {serverError}
              </ThemedText>
            ) : null}

            <Button title="Sign in" loading={isSubmitting} onPress={submit} />

            {canUnlock ? (
              <Button
                variant="link"
                title="Sign in with Face ID"
                style={styles.faceId}
                onPress={() => router.push('/unlock')}
                icon={
                  <SymbolView
                    name={{ ios: 'lock', android: 'lock', web: 'lock' }}
                    size={16}
                    tintColor={theme.primary}
                  />
                }
              />
            ) : null}
          </ThemedView>
        </KeyboardAwareScrollView>
        <ThemedText themeColor="textSecondary" style={styles.version}>
          Version {APP_VERSION}
          {env === 'prod' ? '' : ` · ${SWITCHABLE_ENVS[env].label}`}
        </ThemedText>
      </SafeAreaView>
      <ForgotPasswordSheet ref={forgotPasswordSheet} />
      {EnvConfig.canSwitchEnv ? <EnvironmentSheet ref={environmentSheet} /> : null}
    </ThemedView>
  );
}

const KEYBOARD_GAP = Spacing.four;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.five,
  },
  card: {
    width: '100%',
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: 'center',
    padding: Spacing.four,
    borderWidth: 1,
    borderRadius: Radius.large,
    ...Shadows.raised,
  },
  logo: {
    alignItems: 'center',
    marginBottom: Spacing.four,
  },
  header: {
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  title: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 700,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: 400,
  },
  form: {
    gap: Spacing.three,
    marginBottom: Spacing.four,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginTop: -Spacing.one,
  },
  serverError: {
    textAlign: 'center',
    marginBottom: Spacing.three,
  },
  faceId: {
    marginTop: Spacing.four,
  },
  version: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 400,
    paddingBottom: Spacing.two,
  },
});
