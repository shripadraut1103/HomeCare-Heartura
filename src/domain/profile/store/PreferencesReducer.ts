import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { SwitchableEnv } from '@/config/EnvConfig';
import type {
  AppearancePreference,
  PreferencesState,
} from '@/domain/profile/interfaces/ProfileInterfaces';
import { PREFERENCES_REDUCER } from '@/store/constants/StoreConstants';

const MAX_AD_HOC_VISITS = 20;

const initialState: PreferencesState = {
  appearance: 'system',
  biometricUnlock: true,
  organization: '',
  apiEnv: null,
  adHocVisitIds: [],
};

const PreferencesReducer = createSlice({
  name: PREFERENCES_REDUCER,
  initialState,
  reducers: {
    setAppearance: (state, action: PayloadAction<AppearancePreference>) => {
      state.appearance = action.payload;
    },
    setBiometricUnlock: (state, action: PayloadAction<boolean>) => {
      state.biometricUnlock = action.payload;
    },
    setOrganization: (state, action: PayloadAction<string>) => {
      state.organization = action.payload;
    },
    setApiEnv: (state, action: PayloadAction<SwitchableEnv>) => {
      state.apiEnv = action.payload;
    },
    addAdHocVisit: (state, action: PayloadAction<string>) => {
      const ids = (state.adHocVisitIds ?? []).filter((id) => id !== action.payload);
      state.adHocVisitIds = [action.payload, ...ids].slice(0, MAX_AD_HOC_VISITS);
    },
  },
});

export default PreferencesReducer.reducer;
export const { setAppearance, setBiometricUnlock, setOrganization, setApiEnv, addAdHocVisit } =
  PreferencesReducer.actions;
