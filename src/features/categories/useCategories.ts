import { useCallback, useEffect, useRef, useState } from 'react';

import {
  createCategory as createCategoryInRepository,
  deleteCategory as deleteCategoryInRepository,
  listCategories,
  renameCategory as renameCategoryInRepository,
} from '@/db/repository';
import type { Category } from '@/db/types';

const categoryLoadErrorMessage = '分类加载失败，请重试。';

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const isMountedRef = useRef(false);
  const latestRequestIdRef = useRef(0);

  const applyCategories = useCallback(
    (nextCategories: Category[], preferredCategoryId?: number) => {
      setCategories(nextCategories);
      setSelectedCategoryId((currentId) => {
        if (
          preferredCategoryId !== undefined &&
          nextCategories.some(
            (category) => category.id === preferredCategoryId,
          )
        ) {
          return preferredCategoryId;
        }
        if (
          currentId !== null &&
          nextCategories.some((category) => category.id === currentId)
        ) {
          return currentId;
        }
        return nextCategories.find((category) => category.isSystem)?.id ?? null;
      });
    },
    [],
  );

  const refreshCategories = useCallback(
    async (preferredCategoryId?: number) => {
      const requestId = ++latestRequestIdRef.current;
      if (isMountedRef.current) {
        setIsLoading(true);
        setLoadError(null);
      }
      try {
        const nextCategories = await listCategories();
        if (
          isMountedRef.current &&
          latestRequestIdRef.current === requestId
        ) {
          applyCategories(nextCategories, preferredCategoryId);
        }
        return nextCategories;
      } catch (error) {
        if (
          isMountedRef.current &&
          latestRequestIdRef.current === requestId
        ) {
          setLoadError(categoryLoadErrorMessage);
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
    },
    [applyCategories],
  );

  const getEditableCategory = useCallback(
    (id: number) => {
      const category = categories.find((item) => item.id === id);
      if (!category) {
        throw new Error('分类不存在');
      }
      if (category.isSystem) {
        throw new Error('未分类不能改名或删除');
      }
      return category;
    },
    [categories],
  );

  const createCategory = useCallback(
    async (name: string) => {
      const createdCategory = await createCategoryInRepository(name);
      if (!isMountedRef.current) {
        return;
      }
      setCategories((currentCategories) => {
        const alreadyExists = currentCategories.some(
          (category) => category.id === createdCategory.id,
        );
        return alreadyExists
          ? currentCategories.map((category) =>
              category.id === createdCategory.id ? createdCategory : category,
            )
          : [...currentCategories, createdCategory];
      });
      setSelectedCategoryId(createdCategory.id);
      await refreshCategories(createdCategory.id).catch(() => undefined);
    },
    [refreshCategories],
  );

  const renameCategory = useCallback(
    async (id: number, name: string) => {
      getEditableCategory(id);
      const renamedCategory = await renameCategoryInRepository(id, name);
      if (!isMountedRef.current) {
        return;
      }
      setCategories((currentCategories) =>
        currentCategories.map((category) =>
          category.id === id ? renamedCategory : category,
        ),
      );
      await refreshCategories().catch(() => undefined);
    },
    [getEditableCategory, refreshCategories],
  );

  const deleteCategory = useCallback(
    async (id: number) => {
      getEditableCategory(id);
      await deleteCategoryInRepository(id);
      if (!isMountedRef.current) {
        return;
      }
      const systemCategoryId =
        categories.find((category) => category.isSystem)?.id ?? null;
      setCategories((currentCategories) =>
        currentCategories.filter((category) => category.id !== id),
      );
      setSelectedCategoryId((currentId) =>
        currentId === id ? systemCategoryId : currentId,
      );
      await refreshCategories().catch(() => undefined);
    },
    [categories, getEditableCategory, refreshCategories],
  );

  useEffect(() => {
    isMountedRef.current = true;
    const requestId = ++latestRequestIdRef.current;

    void listCategories()
      .then((nextCategories) => {
        if (
          isMountedRef.current &&
          latestRequestIdRef.current === requestId
        ) {
          applyCategories(nextCategories);
        }
      })
      .catch(() => {
        if (
          isMountedRef.current &&
          latestRequestIdRef.current === requestId
        ) {
          setLoadError(categoryLoadErrorMessage);
        }
      })
      .finally(() => {
        if (
          isMountedRef.current &&
          latestRequestIdRef.current === requestId
        ) {
          setIsLoading(false);
        }
      });

    return () => {
      isMountedRef.current = false;
      latestRequestIdRef.current += 1;
    };
  }, [applyCategories]);

  return {
    categories,
    createCategory,
    deleteCategory,
    isLoading,
    loadError,
    renameCategory,
    selectedCategoryId,
    selectCategory: setSelectedCategoryId,
    refreshCategories,
  };
}
