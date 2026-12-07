import { describe, expect, it } from "vitest";
import { rankFolders } from "../src/core/folders";

describe("rankFolders", () => {
	it("keeps the exact and prefix matches when they load after more than `limit` other matches", () => {
		const noise = Array.from({ length: 60 }, (_, i) => `Archive/${i}/math`);
		const result = rankFolders([...noise, "Math/Topics", "Math"], "math", 50);
		expect(result).toHaveLength(50);
		expect(result.slice(0, 2)).toEqual(["Math", "Math/Topics"]);
	});
	it("ranks exact, then prefix, then substring, alphabetical within each", () => {
		expect(rankFolders(["b/work", "Workshop", "a/work", "Work/x", "Work", "Other"], " work ", 50)).toEqual(["Work", "Work/x", "Workshop", "a/work", "b/work"]);
	});
	it("lists the first folders alphabetically for an empty query", () => {
		expect(rankFolders(["c", "b", "/", "a"], "", 3)).toEqual(["/", "a", "b"]);
	});
});
