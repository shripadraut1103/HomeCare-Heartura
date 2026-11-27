import { AUTO_LOCK_MS, isIdleSince, lockAfterInactivityAction } from '@/domain/auth/autoLock';
import { setBiometricUnlock } from '@/domain/profile/store/PreferencesReducer';
import { createStore } from '@/store/storeConfig';

jest.mock('@/domain/auth/store/async-actions/AuthAsyncActions', () => {
  const actual = jest.requireActual('@/domain/auth/store/async-actions/AuthAsyncActions');
  const { createAsyncThunk } = jest.requireActual('@reduxjs/toolkit');
  return { ...actual, logoutAction: createAsyncThunk('auth/logout', async () => undefined) };
});

const signedInStore = (biometric: boolean) => {
  const store = createStore();
  store.dispatch(setBiometricUnlock(biometric));
  store.dispatch({
    type: 'auth/tokensRefreshed',
    payload: { access: 'a', refresh: 'r', access_expires_at: '', refresh_expires_at: '' },
  });
  store.dispatch({ type: 'auth/unlockSession' });
  return store;
};

describe('isIdleSince', () => {
  it('is idle only after 5 minutes', () => {
    expect(isIdleSince(null, 10_000_000)).toBe(false);
    expect(isIdleSince(0, AUTO_LOCK_MS - 1)).toBe(false);
    expect(isIdleSince(0, AUTO_LOCK_MS)).toBe(true);
  });
});

describe('lockAfterInactivityAction', () => {
  it('locks over the open screen when Face ID / fingerprint is on', async () => {
    const store = signedInStore(true);
    await store.dispatch(lockAfterInactivityAction());

    expect(store.getState().auth).toMatchObject({ isLoggedIn: true, locked: true });
  });

  it('signs out when Face ID / fingerprint is off', async () => {
    const store = signedInStore(false);
    await store.dispatch(lockAfterInactivityAction());

    expect(store.getState().auth).toMatchObject({ isLoggedIn: false, locked: false });
  });
});
