import { useBottomSheetModal } from '@gorhom/bottom-sheet';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useAppSelector } from '@/store/hooks';

export function useLockScreen() {
  const locked = useAppSelector((state) => state.auth.isLoggedIn && state.auth.locked);
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const { dismissAll } = useBottomSheetModal();
  const shown = useRef(false);

  useEffect(() => {
    if (locked && !shown.current) {
      shown.current = true;
      if (Platform.OS === 'android') dismissAll();
      router.push('/lock');
    } else if (!locked && shown.current) {
      shown.current = false;
      if (isLoggedIn && router.canGoBack()) router.back();
    }
  }, [locked, isLoggedIn, dismissAll]);
}
