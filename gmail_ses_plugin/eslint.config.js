import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";
import prettier from "eslint-config-prettier";
import importPlugin from "eslint-plugin-import";
import promise from "eslint-plugin-promise";
import jsdoc from "eslint-plugin-jsdoc";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  prettier,
  {
    files: ["**/*.ts"],
    plugins: {
      import: importPlugin,
      promise,
      jsdoc
    },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: {
        project: "./tsconfig.json"
      },
      globals: {
        ...globals.node,
        ...globals.es2022
      }
    },
    ignores: ["dist/**"],
    rules: {
      "import/order": [
        "warn",
        {
          "groups": [
            ["builtin", "external"],
            ["internal", "parent", "sibling", "index"]
          ],
          "newlines-between": "always",
          "alphabetize": {
            "order": "asc",
            "caseInsensitive": true
          }
        }
      ],
      "promise/always-return": "warn",
      "jsdoc/check-alignment": "warn",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-floating-promises": "error"
    }
  }
);

