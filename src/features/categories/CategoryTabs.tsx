import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import type { Category } from '@/db/types';
import { colors, radii, sizes, spacing } from '@/theme';

type CategoryTabsProps = {
  categories: Category[];
  selectedCategoryId: number | null;
  onSelect: (categoryId: number) => void;
};

export function CategoryTabs({
  categories,
  selectedCategoryId,
  onSelect,
}: CategoryTabsProps) {
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.container}>
      {categories.map((category) => {
        const selected = category.id === selectedCategoryId;
        return (
          <Pressable
            accessibilityLabel={category.name}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            key={category.id}
            onPress={() => onSelect(category.id)}
            style={[styles.tab, selected && styles.selectedTab]}>
            <Text
              ellipsizeMode="tail"
              numberOfLines={1}
              style={[styles.tabText, selected && styles.selectedTabText]}>
              {category.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 0,
    minHeight: 50,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  content: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    minWidth: sizes.categoryTabMinWidth,
    maxWidth: sizes.categoryTabMaxWidth,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  selectedTab: {
    backgroundColor: colors.accentSoft,
  },
  tabText: {
    flexShrink: 1,
    color: colors.textMuted,
    fontWeight: '600',
  },
  selectedTabText: {
    color: colors.accent,
    fontWeight: '700',
  },
});
