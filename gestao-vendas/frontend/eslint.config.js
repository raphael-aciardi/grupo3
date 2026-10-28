import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

/**
 * Regras de dependência entre camadas.
 *   presentation -> application -> domain
 *   infrastructure -> domain
 *   app -> todas (composição)
 * Cada camada proíbe imports (por alias "@/" ou relativos "../") das camadas que não pode ver.
 */
const camada = (nome) => ({
  regex: `^(@/|(\.\./)+)${nome}(/|$)`,
  message: `Violação de camada: não importe "${nome}" a partir daqui. Veja README.md (Arquitetura em camadas).`,
})

const semReact = [
  { regex: '^react(-dom|-router|-router-dom|-hook-form)?(/|$)', message: 'Esta camada não pode depender de React.' },
  { regex: '^@hookform/', message: 'Esta camada não pode depender de React Hook Form.' },
  { regex: '^(lucide-react|sonner|radix-ui)(/|$)', message: 'Esta camada não pode depender de bibliotecas de UI.' },
]

const semHttpDireto = [
  { name: 'fetch', message: 'Use as interfaces de repositório (domain/ports); só a infrastructure fala HTTP.' },
  { name: 'XMLHttpRequest', message: 'Use as interfaces de repositório (domain/ports); só a infrastructure fala HTTP.' },
]

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...semReact,
            camada('application'),
            camada('infrastructure'),
            camada('presentation'),
            camada('app'),
          ],
        },
      ],
      'no-restricted-globals': ['error', ...semHttpDireto, { name: 'localStorage', message: 'Domain é puro.' }, { name: 'sessionStorage', message: 'Domain é puro.' }],
    },
  },
  {
    files: ['src/application/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [camada('infrastructure'), camada('presentation'), camada('app')] },
      ],
      'no-restricted-globals': ['error', ...semHttpDireto],
    },
  },
  {
    files: ['src/infrastructure/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...semReact,
            camada('application'),
            camada('presentation'),
            camada('app'),
          ],
        },
      ],
    },
  },
  {
    files: ['src/presentation/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [camada('infrastructure'), camada('app')] },
      ],
      'no-restricted-globals': ['error', ...semHttpDireto],
    },
  },
  {
    // Componentes gerados pelo shadcn exportam variantes junto dos componentes.
    files: ['src/presentation/components/ui/**/*.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    files: ['*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
)
