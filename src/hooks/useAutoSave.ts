import { useEffect, useRef, useState } from 'react';

export type AutoSaveResult<T> =
  | { status: 'saved'; value: T }
  | { status: 'retry' };

type UseAutoSaveOptions<T> = {
  isEqual?(left: T, right: T): boolean;
  onSave(value: T): Promise<AutoSaveResult<T>>;
};

const MAX_UNMOUNT_SAVE_ATTEMPTS = 3;

export function useAutoSave<T>(_options: UseAutoSaveOptions<T>) {
  const [isSaving, setIsSaving] = useState(false);
  const optionsRef = useRef(_options);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedValueRef = useRef<T | undefined>(undefined);
  const hasSavedValueRef = useRef(false);
  const latestValueRef = useRef<T | undefined>(undefined);
  const hasLatestValueRef = useRef(false);
  const savingPromiseRef = useRef<Promise<void> | null>(null);
  const queuedWhileSavingRef = useRef(false);
  const isSavingRef = useRef(false);
  const latestRevisionRef = useRef(0);
  const adoptSavingResultRevisionRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const flushWithRetryRef = useRef<
    (value?: T, attempts?: number) => Promise<void>
  >(async () => {});

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const valuesAreEqual = (left: T, right: T) =>
    (optionsRef.current.isEqual ?? Object.is)(left, right);

  const hasUnsavedValue = () =>
    hasLatestValueRef.current &&
    (!hasSavedValueRef.current ||
      !valuesAreEqual(
        savedValueRef.current as T,
        latestValueRef.current as T,
      ));

  const setLatestValue = (value: T) => {
    latestRevisionRef.current += 1;
    latestValueRef.current = value;
    hasLatestValueRef.current = true;
  };

  const runSave = async () => {
    clearTimer();
    if (savingPromiseRef.current) {
      queuedWhileSavingRef.current = true;
      return savingPromiseRef.current;
    }
    if (
      !hasLatestValueRef.current ||
      (hasSavedValueRef.current &&
        valuesAreEqual(
          savedValueRef.current as T,
          latestValueRef.current as T,
        ))
    ) {
      return;
    }

    const value = latestValueRef.current as T;
    queuedWhileSavingRef.current = false;
    isSavingRef.current = true;
    if (isMountedRef.current) {
      setIsSaving(true);
    }
    const savingPromise = (async () => {
      try {
        const result = await optionsRef.current.onSave(value);
        if (result.status === 'saved') {
          savedValueRef.current = result.value;
          hasSavedValueRef.current = true;
          if (
            adoptSavingResultRevisionRef.current !== null &&
            latestRevisionRef.current ===
              adoptSavingResultRevisionRef.current
          ) {
            latestValueRef.current = result.value;
            hasLatestValueRef.current = true;
          }
        }
      } finally {
        adoptSavingResultRevisionRef.current = null;
        savingPromiseRef.current = null;
        isSavingRef.current = false;
        if (isMountedRef.current) {
          setIsSaving(false);
        }
        const shouldSaveLatest =
          queuedWhileSavingRef.current &&
          hasLatestValueRef.current &&
          (!hasSavedValueRef.current ||
            !valuesAreEqual(
              savedValueRef.current as T,
              latestValueRef.current as T,
            ));
        queuedWhileSavingRef.current = false;
        if (shouldSaveLatest) {
          await runSave();
        }
      }
    })();
    savingPromiseRef.current = savingPromise;
    return savingPromise;
  };

  const flushWithRetry = async (
    value?: T,
    attempts = MAX_UNMOUNT_SAVE_ATTEMPTS,
  ) => {
    if (value !== undefined) {
      setLatestValue(value);
    }
    const maximumAttempts = Number.isFinite(attempts)
      ? Math.max(0, Math.floor(attempts))
      : MAX_UNMOUNT_SAVE_ATTEMPTS;
    for (
      let attempt = 0;
      attempt < maximumAttempts && hasUnsavedValue();
      attempt += 1
    ) {
      try {
        await runSave();
      } catch {
        // Keep the draft dirty for the next bounded attempt.
      }
    }
  };

  useEffect(() => {
    optionsRef.current = _options;
    flushWithRetryRef.current = flushWithRetry;
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearTimer();
      void flushWithRetryRef.current();
    };
  }, []);

  return {
    cancel() {
      clearTimer();
      queuedWhileSavingRef.current = false;
      latestRevisionRef.current += 1;
      adoptSavingResultRevisionRef.current = savingPromiseRef.current
        ? latestRevisionRef.current
        : null;
      if (hasSavedValueRef.current) {
        latestValueRef.current = savedValueRef.current;
        hasLatestValueRef.current = true;
      } else {
        latestValueRef.current = undefined;
        hasLatestValueRef.current = false;
      }
    },
    flushWithRetry,
    isSaving,
    isSavingNow: () => isSavingRef.current,
    markSaved(value: T) {
      clearTimer();
      latestRevisionRef.current += 1;
      adoptSavingResultRevisionRef.current = null;
      savedValueRef.current = value;
      hasSavedValueRef.current = true;
      latestValueRef.current = value;
      hasLatestValueRef.current = true;
    },
    saveNow: async (value?: T) => {
      if (value !== undefined) {
        setLatestValue(value);
      }
      await runSave();
    },
    schedule(value: T) {
      clearTimer();
      setLatestValue(value);
      if (
        hasSavedValueRef.current &&
        valuesAreEqual(savedValueRef.current as T, value)
      ) {
        return;
      }
      timerRef.current = setTimeout(() => {
        void runSave();
      }, 500);
    },
  };
}
