module.exports = {
  root: true,
  env: {
    node: true,
    jest: true,
  },

  extends: ['eslint:recommended'],

  // Use @typescript-eslint parser when available.
  parser: '@typescript-eslint/parser',

  plugins: ['@typescript-eslint'],

  ignorePatterns: ['dist/', 'node_modules/'],

  overrides: [
    {
      files: ['src/**/*.ts', 'test/**/*.ts'],
      parserOptions: {
        project: './tsconfig.eslint.json',
        tsconfigRootDir: __dirname,
      },
      rules: {
        // Disable explicit-any usage checks (tests use `any` frequently).
        '@typescript-eslint/no-explicit-any': 'off',
        'no-explicit-any': 'off',
      },
    },
  ],
};






