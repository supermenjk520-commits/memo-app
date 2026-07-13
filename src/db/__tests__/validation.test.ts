import {
  assertCategoryCanBeChanged,
  isBlankNote,
  validateCategoryName,
} from '../validation';

describe('category validation', () => {
  it('trims a valid category name', () => {
    expect(validateCategoryName('  学习  ', [])).toBe('学习');
  });

  it.each([
    ['', '分类名称不能为空'],
    ['   ', '分类名称不能为空'],
    ['这是一个超过二十个字符限制的分类名称不能保存', '分类名称不能超过20个字符'],
  ])('rejects invalid name %p', (name, message) => {
    expect(() => validateCategoryName(name, [])).toThrow(message);
  });

  it('rejects a duplicate category name after trimming', () => {
    expect(() =>
      validateCategoryName(' 学习 ', [{ id: 2, name: '学习' }]),
    ).toThrow('分类名称不能重复');
  });

  it('allows an unchanged name when renaming the same category', () => {
    expect(validateCategoryName('学习', [{ id: 2, name: '学习' }], 2)).toBe('学习');
  });

  it('protects the system category from rename and delete', () => {
    const systemCategory = {
      id: 1,
      name: '未分类',
      isSystem: true,
      createdAt: 1,
    };

    expect(() => assertCategoryCanBeChanged(systemCategory)).toThrow(
      '未分类不能改名或删除',
    );
  });
});

describe('note validation', () => {
  it('treats whitespace-only title and content as blank', () => {
    expect(isBlankNote({ title: '  ', content: '\n\t' })).toBe(true);
  });

  it('keeps a note that only has content', () => {
    expect(isBlankNote({ title: '', content: '只有正文' })).toBe(false);
  });
});
