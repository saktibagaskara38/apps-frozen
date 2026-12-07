import vitals from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...vitals,
  ...ts,
  { ignores: [".next/**", "public/sw.js", "node_modules/**", "supabase/functions/**"] },
  { rules: { "@typescript-eslint/no-explicit-any": "error" } },
];
export default config;
