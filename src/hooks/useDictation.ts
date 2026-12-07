import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Platform } from 'react-native';

export const SILENCE_STOP_MS = 10_000;

type Owner = { id: string; stop: () => void } | null;

let owner: Owner = null;
let supportedCache: boolean | null = null;

function isSupported() {
  if (supportedCache !== null) return supportedCache;
  try {
    supportedCache =
      Platform.OS !== 'web' &&
      ExpoSpeechRecognitionModule.isRecognitionAvailable() &&
      ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
  } catch {
    supportedCache = false;
  }
  return supportedCache;
}

export type DictationProblem = 'permission' | 'failed';

export function useDictation(
  onText: (text: string) => void,
  onProblem?: (problem: DictationProblem) => void
) {
  const id = useId();
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const silence = useRef<ReturnType<typeof setTimeout> | null>(null);
  const started = useRef(false);
  const onTextRef = useRef(onText);
  const onProblemRef = useRef(onProblem);

  useEffect(() => {
    onTextRef.current = onText;
    onProblemRef.current = onProblem;
  }, [onProblem, onText]);

  const mine = () => owner?.id === id;

  const clearSilence = () => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = null;
  };

  const stop = useCallback(() => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = null;
    setInterim('');
    setListening(false);
    if (owner?.id === id) ExpoSpeechRecognitionModule.stop();
  }, [id]);

  const armSilence = useCallback(() => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = setTimeout(stop, SILENCE_STOP_MS);
  }, [stop]);

  const start = useCallback(async () => {
    if (!isSupported()) return;
    owner?.stop();
    const permission = await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync();
    if (!permission.granted) {
      onProblemRef.current?.('permission');
      return;
    }
    owner = { id, stop };
    started.current = false;
    setInterim('');
    setListening(true);
    armSilence();
    ExpoSpeechRecognitionModule.start({
      lang: 'en-US',
      interimResults: true,
      continuous: true,
      requiresOnDeviceRecognition: true,
      addsPunctuation: true,
      androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: SILENCE_STOP_MS },
    });
  }, [armSilence, id, stop]);

  useSpeechRecognitionEvent('start', () => {
    if (mine()) started.current = true;
  });

  useSpeechRecognitionEvent('result', (event) => {
    if (!mine() || !started.current) return;
    armSilence();
    const transcript = event.results[0]?.transcript ?? '';
    if (event.isFinal) {
      setInterim('');
      if (transcript.trim()) onTextRef.current(transcript);
    } else {
      setInterim(transcript);
    }
  });

  useSpeechRecognitionEvent('end', () => {
    if (!mine() || !started.current) return;
    started.current = false;
    owner = null;
    clearSilence();
    setInterim('');
    setListening(false);
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!mine()) return;
    if (!started.current) {
      owner = null;
      clearSilence();
      setListening(false);
    }
    if (event.error !== 'aborted' && event.error !== 'no-speech') {
      onProblemRef.current?.(event.error === 'not-allowed' ? 'permission' : 'failed');
    }
  });

  useEffect(
    () => () => {
      if (silence.current) clearTimeout(silence.current);
      if (owner?.id === id) {
        owner = null;
        ExpoSpeechRecognitionModule.abort();
      }
    },
    [id]
  );

  return { supported: isSupported(), listening, interim, start, stop };
}
