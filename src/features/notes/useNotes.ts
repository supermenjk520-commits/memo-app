import { useCallback, useEffect, useRef, useState } from 'react';

import { listNotes } from '@/db/repository';
import type { Note } from '@/db/types';

const noteLoadErrorMessage = '笔记加载失败，请重试。';

function sortNotes(notes: Note[]) {
  return [...notes].sort(
    (left, right) =>
      right.updatedAt - left.updatedAt || right.id - left.id,
  );
}

export function useNotes(categoryId: number | null) {
  const [notesState, setNotesState] = useState<{
    categoryId: number | null;
    notes: Note[];
  }>({ categoryId, notes: [] });
  const [isLoading, setIsLoading] = useState(categoryId !== null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const isMountedRef = useRef(false);
  const latestRequestIdRef = useRef(0);

  const loadNotes = useCallback(async (clearExisting: boolean) => {
    const requestId = ++latestRequestIdRef.current;

    if (categoryId === null) {
      if (isMountedRef.current) {
        setNotesState({ categoryId, notes: [] });
        setLoadError(null);
        setIsLoading(false);
      }
      return [];
    }

    if (isMountedRef.current) {
      if (clearExisting) {
        setNotesState({ categoryId, notes: [] });
      }
      setLoadError(null);
      setIsLoading(true);
    }

    try {
      const nextNotes = sortNotes(await listNotes(categoryId));
      if (
        isMountedRef.current &&
        latestRequestIdRef.current === requestId
      ) {
        setNotesState({ categoryId, notes: nextNotes });
      }
      return nextNotes;
    } catch (error) {
      if (
        isMountedRef.current &&
        latestRequestIdRef.current === requestId
      ) {
        setLoadError(noteLoadErrorMessage);
      }
      throw error;
    } finally {
      if (
        isMountedRef.current &&
        latestRequestIdRef.current === requestId
      ) {
        setIsLoading(false);
      }
    }
  }, [categoryId]);

  const refreshNotes = useCallback(
    () => loadNotes(false),
    [loadNotes],
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      latestRequestIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    let isCurrentEffect = true;
    queueMicrotask(() => {
      if (isCurrentEffect) {
        void loadNotes(true).catch(() => undefined);
      }
    });
    return () => {
      isCurrentEffect = false;
    };
  }, [loadNotes]);

  const isCurrentCategory = notesState.categoryId === categoryId;

  return {
    isLoading: isCurrentCategory ? isLoading : categoryId !== null,
    loadError: isCurrentCategory ? loadError : null,
    notes: isCurrentCategory ? notesState.notes : [],
    refreshNotes,
  };
}
