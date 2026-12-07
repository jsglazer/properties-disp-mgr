import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({
	MarkdownView: class {
		setViewData() {}
	},
	Plugin: class {
		constructor(public app: unknown) {}
		loadData = () => Promise.resolve({ rules: [{ id: "r1", type: "folder", value: "Work", recursive: true, enabled: true }] });
		addSettingTab() {}
		addCommand() {}
		register() {}
		registerEvent() {}
	},
}));
vi.mock("../src/settings-tab", () => ({ PdmSettingTab: class {} }));

import { MarkdownView } from "obsidian";
import PropertiesDisplayManager from "../src/main";

type Cache = { frontmatter?: Record<string, unknown> };

async function setup(path: string) {
	const file = { path };
	let cache: Cache | null = null;
	let onChanged: (file: unknown, data: string, cache: Cache) => void = () => undefined;
	const panel = {
		collapsed: false,
		setCollapse(value: boolean) {
			this.collapsed = value;
		},
	};
	const view = Object.assign(new (MarkdownView as unknown as new () => object)(), { file, metadataEditor: panel });
	const app = {
		metadataCache: {
			getFileCache: () => cache,
			on: (_name: string, callback: typeof onChanged) => {
				onChanged = callback;
			},
		},
		workspace: { onLayoutReady: () => undefined, getLeavesOfType: () => [{ view }] },
	};
	const plugin = new (PropertiesDisplayManager as unknown as new (app: unknown) => PropertiesDisplayManager)(app);
	await plugin.onload();
	return {
		panel,
		load: () => plugin.applyToView(view),
		index: (frontmatter?: Record<string, unknown>, target: unknown = file) => {
			const next = { frontmatter };
			if (target === file) cache = next;
			onChanged(target, "", next);
		},
	};
}

describe("note loaded before the metadata cache has an entry", () => {
	let work: Awaited<ReturnType<typeof setup>>;
	let other: Awaited<ReturnType<typeof setup>>;
	beforeEach(async () => {
		work = await setup("Work/a.md");
		other = await setup("Other/a.md");
	});

	it("applies a collapse or expand override once the note is indexed", () => {
		other.load();
		expect(other.panel.collapsed).toBe(false);
		other.index({ propdispmgr: "collapse" });
		expect(other.panel.collapsed).toBe(true);

		work.load();
		expect(work.panel.collapsed).toBe(true);
		work.index({ propdispmgr: "expand" });
		expect(work.panel.collapsed).toBe(false);
	});
	it("re-checks only once", () => {
		other.load();
		other.index({});
		other.index({ propdispmgr: "collapse" });
		expect(other.panel.collapsed).toBe(false);
	});
	it("does not re-collapse a panel the user opened when the decision is unchanged", () => {
		work.load();
		work.panel.collapsed = false;
		work.index({ title: "x" });
		expect(work.panel.collapsed).toBe(false);
	});
	it("ignores changes to other files and to notes that were already indexed", () => {
		other.load();
		other.index({ propdispmgr: "collapse" }, { path: "Other/b.md" });
		expect(other.panel.collapsed).toBe(false);

		work.index({});
		work.load();
		work.index({ propdispmgr: "expand" });
		expect(work.panel.collapsed).toBe(true);
	});
});
