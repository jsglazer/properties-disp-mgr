import { defineConfig } from "vitest/config";

// src/core/ and src/adapter.ts do not import `obsidian`, so their tests run
// headless with no stubbing. Only main.test.ts mocks `obsidian` (types-only package).
export default defineConfig({
	test: {
		include: ["tests/**/*.test.ts"],
		environment: "node",
	},
});
