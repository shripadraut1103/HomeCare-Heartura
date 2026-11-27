import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useFocusedInputHandler } from 'react-native-keyboard-controller';
import { useSharedValue } from 'react-native-reanimated';

import { AUTO_LOCK_MS, lockAfterInactivityAction } from '@/domain/auth/autoLock';
import { markLastActive } from '@/domain/auth/store/AuthReducer';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

const CHECK_EVERY_MS = 15_000;

export function AutoLock({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const active = useAppSelector((state) => state.auth.isLoggedIn && !state.auth.locked);
  const lastTouch = useRef(0);
  const lastKey = useSharedValue(0);

  const touch = useCallback(() => {
    lastTouch.current = Date.now();
  }, []);

  useFocusedInputHandler(
    {
      onChangeText: () => {
        'worklet';
        lastKey.value = Date.now();
      },
    },
    []
  );

  useEffect(() => {
    if (!active) return;
    lastTouch.current = Date.now();
    const lastActive = () => Math.max(lastTouch.current, lastKey.value);
    const check = () => {
      if (Date.now() - lastActive() >= AUTO_LOCK_MS) void dispatch(lockAfterInactivityAction());
    };

    const timer = setInterval(check, CHECK_EVERY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
      else if (state === 'background') dispatch(markLastActive(lastActive()));
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [active, dispatch, lastKey]);

  return (
    <View
      style={styles.root}
      onTouchStartCapture={touch}
      onTouchMoveCapture={touch}
      onTouchEndCapture={touch}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
