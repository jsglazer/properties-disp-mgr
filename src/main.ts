import { MarkdownView, Plugin, type CachedMetadata, type TFile } from "obsidian";
import { applyDecision, installHooks } from "./adapter";
import { decide, type Decision } from "./core/decide";
import { compileRules, type CompiledRules } from "./core/rules";
import { normalizeSettings, type PdmSettings } from "./core/settings";
import { PdmSettingTab } from "./settings-tab";

export default class PropertiesDisplayManager extends Plugin {
	settings!: PdmSettings;
	compiled!: CompiledRules;
	/** Files decided before Obsidian had indexed them → the decision made without frontmatter. */
	private readonly awaitingCache = new WeakMap<TFile, Decision>();

	async onload(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
		this.compiled = compileRules(this.settings.rules);

		this.addSettingTab(new PdmSettingTab(this.app, this));
		this.addCommand({
			id: "apply-rules-to-open-notes",
			name: "Apply rules to open notes",
			callback: () => this.applyToOpenViews(),
		});

		// Fires right after Obsidian restores its own fold state on file load and
		// on reading/editing mode switches. The uninstaller runs on unload.
		this.register(installHooks(MarkdownView.prototype, (view) => this.applyToView(view)));

		// A just-created or just-synced note can load before it is indexed.
		this.registerEvent(this.app.metadataCache.on("changed", (file, _data, cache) => this.recheck(file, cache)));

		// Notes restored with the workspace were loaded before the hook existed.
		this.app.workspace.onLayoutReady(() => this.applyToOpenViews());
	}

	async saveSettings(): Promise<void> {
		this.compiled = compileRules(this.settings.rules);
		await this.saveData(this.settings);
	}

	applyToView(view: unknown): void {
		if (!(view instanceof MarkdownView) || !view.file) return;
		const cache = this.app.metadataCache.getFileCache(view.file);
		const decision = decide(view.file.path, cache?.frontmatter, this.settings, this.compiled);
		if (cache) this.awaitingCache.delete(view.file);
		else this.awaitingCache.set(view.file, decision);
		applyDecision(view, decision);
	}

	/**
	 * Runs once per file that loaded without a cache entry. Acts only if the
	 * frontmatter changes the decision, so a panel the user has since opened (say,
	 * to add the first property to an empty note) is not collapsed again.
	 */
	private recheck(file: TFile, cache: CachedMetadata): void {
		const earlier = this.awaitingCache.get(file);
		if (earlier === undefined) return;
		this.awaitingCache.delete(file);
		const decision = decide(file.path, cache.frontmatter, this.settings, this.compiled);
		if (decision === earlier) return;
		for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
			if (leaf.view instanceof MarkdownView && leaf.view.file === file) applyDecision(leaf.view, decision);
		}
	}

	applyToOpenViews(): void {
		for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
			this.applyToView(leaf.view);
		}
	}
}
