import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['api/**', 'dist', 'dist-artifact-preview', 'node_modules', 'vendor', 'test-results', 'playwright-report', 'src/places/places.json'] },
  ...tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'off',          // library entries are loosely typed JSON
      '@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }],
      'no-control-regex': 'off',                            // control characters are stripped from names on purpose
    },
  },
  { files: ['tests/**'], rules: { '@typescript-eslint/ban-ts-comment': 'off', '@typescript-eslint/no-unused-vars': 'off', 'react-hooks/rules-of-hooks': 'off' } },
);
