export type AppEnv = 'dev' | 'qa' | 'uat' | 'prod';

const APP_ENVS: readonly AppEnv[] = ['dev', 'qa', 'uat', 'prod'];

const isAppEnv = (value: string | undefined): value is AppEnv =>
  APP_ENVS.some((env) => env === value);

const appEnv = process.env.EXPO_PUBLIC_APP_ENV;

if (!isAppEnv(appEnv)) {
  throw new Error(`EXPO_PUBLIC_APP_ENV must be one of ${APP_ENVS.join(', ')} (got "${appEnv}").`);
}

export type SwitchableEnv = Exclude<AppEnv, 'prod'>;

export const SWITCHABLE_ENVS: Record<SwitchableEnv, { label: string; apiUrl: string }> = {
  dev: { label: 'Dev', apiUrl: 'https://d30s9lo6ha6axd.cloudfront.net' },
  qa: { label: 'QA', apiUrl: 'https://d37hwu5fijm6v5.cloudfront.net' },
  uat: { label: 'UAT', apiUrl: 'https://d2fukzxi6vm8ai.cloudfront.net' },
};

export const EnvConfig = {
  appEnv,
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  canSwitchEnv: appEnv !== 'prod',
} as const;

const DEFAULT_SWITCHABLE_ENV: SwitchableEnv = 'uat';

export const activeEnv = (selected: SwitchableEnv | null | undefined): AppEnv =>
  EnvConfig.canSwitchEnv ? (selected ?? DEFAULT_SWITCHABLE_ENV) : EnvConfig.appEnv;

export const apiUrlFor = (selected: SwitchableEnv | null | undefined) =>
  EnvConfig.canSwitchEnv
    ? SWITCHABLE_ENVS[selected ?? DEFAULT_SWITCHABLE_ENV].apiUrl
    : EnvConfig.apiUrl;
