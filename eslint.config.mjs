import ts from 'typescript-eslint';
export default ts.config(
  {
    ignores: [
      '.local/**',
      '.pnpm-store/**',
      'apps/client/android/**',
      'apps/client/ios/**',
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.next-production/**',
      '**/.expo/**',
      '**/payload-types.ts',
      '**/migrations/**',
    ],
  },
  ...ts.configs.recommended,
  {
    files: ['apps/client/{app,src}/**/*.tsx'],
    rules: {
      // Metro resolves bundled media through static require() calls.
      '@typescript-eslint/no-require-imports': [
        'error',
        { allow: ['^(?:\\.\\./)+assets/[\\w/-]+\\.(?:png|ttf|wav)$'] },
      ],
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_' },
      ],
    },
  },
);
