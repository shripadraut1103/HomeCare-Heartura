import { createAsyncThunk } from '@reduxjs/toolkit';

import { lockSession } from '@/domain/auth/store/AuthReducer';
import { logoutAction } from '@/domain/auth/store/async-actions/AuthAsyncActions';
import { setToastMessage } from '@/store/common-reducer/ToastReducer';
import { AUTH_REDUCER } from '@/store/constants/StoreConstants';
import type { RootState } from '@/store/storeConfig';

export const AUTO_LOCK_MS = 5 * 60_000;

export const isIdleSince = (lastActiveAt: number | null, now = Date.now()) =>
  lastActiveAt !== null && now - lastActiveAt >= AUTO_LOCK_MS;

export const lockAfterInactivityAction = createAsyncThunk<void, void, { state: RootState }>(
  AUTH_REDUCER + '/lockAfterInactivity',
  async (_, { dispatch, getState }) => {
    const { auth, preferences } = getState();
    if (!auth.isLoggedIn || auth.locked) return;
    if (preferences.biometricUnlock) {
      dispatch(lockSession());
      return;
    }
    dispatch(
      setToastMessage({
        message: 'Signed out after 5 minutes of no activity.',
        type: 'warning',
      })
    );
    await dispatch(logoutAction());
  }
);
