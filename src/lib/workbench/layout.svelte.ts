export type MobileTab = 'files' | 'editor' | 'preview' | 'console';

const PANES_KEY = 'mc-panes';

function clamp(v: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, v));
}

export interface LayoutStore {
	readonly isMobile: boolean;
	mobileTab: MobileTab;
	readonly treeW: number;
	readonly rightW: number;
	readonly consoleH: number;
	readonly sidebarCollapsed: boolean;
	readonly consoleCollapsed: boolean;
	mount(): () => void;
	toggleSidebar(): void;
	toggleConsole(): void;
	onTreeSplitterDelta(delta: number): void;
	onRightSplitterDelta(delta: number): void;
	onConsoleSplitterDelta(delta: number): void;
	persistPanes(): void;
}

export function createLayoutStore(): LayoutStore {
	let isMobile = $state(false);
	let mobileTab = $state<MobileTab>('editor');
	let treeW = $state(200);
	let rightW = $state(560);
	let consoleH = $state(220);
	let sidebarCollapsed = $state(false);
	let consoleCollapsed = $state(false);

	function persistPanes() {
		try {
			localStorage.setItem(
				PANES_KEY,
				JSON.stringify({ treeW, rightW, consoleH, sidebarCollapsed, consoleCollapsed })
			);
		} catch {
			/* private mode */
		}
	}

	function toggleSidebar() {
		sidebarCollapsed = !sidebarCollapsed;
		persistPanes();
	}

	function toggleConsole() {
		consoleCollapsed = !consoleCollapsed;
		persistPanes();
	}

	function onTreeSplitterDelta(d: number) {
		const maxTree = Math.max(140, window.innerWidth - rightW - 280);
		treeW = clamp(treeW + d, 140, Math.min(360, maxTree));
	}

	function onRightSplitterDelta(d: number) {
		const maxRight = Math.max(280, window.innerWidth - treeW - 280);
		rightW = clamp(rightW - d, 280, Math.min(960, maxRight));
	}

	function onConsoleSplitterDelta(d: number) {
		consoleH = clamp(consoleH - d, 80, 640);
	}

	function mount(): () => void {
		const mq = window.matchMedia('(max-width: 767px)');
		isMobile = mq.matches;

		const onResize = () => {
			isMobile = mq.matches;
			if (!isMobile) {
				const available = window.innerWidth;
				if (available - treeW - rightW < 260) {
					rightW = clamp(Math.floor(available * 0.45), 280, Math.max(280, available - treeW - 260));
				}
			}
		};

		mq.addEventListener('change', onResize);
		window.addEventListener('resize', onResize);

		try {
			const panes = JSON.parse(localStorage.getItem(PANES_KEY) ?? 'null');
			if (panes && typeof panes === 'object') {
				if (typeof panes.treeW === 'number' && Number.isFinite(panes.treeW)) {
					treeW = clamp(panes.treeW, 140, 420);
				}
				if (typeof panes.rightW === 'number' && Number.isFinite(panes.rightW)) {
					rightW = clamp(panes.rightW, 300, 960);
				}
				if (typeof panes.consoleH === 'number' && Number.isFinite(panes.consoleH)) {
					consoleH = clamp(panes.consoleH, 80, 640);
				}
				if (typeof panes.sidebarCollapsed === 'boolean') {
					sidebarCollapsed = panes.sidebarCollapsed;
				}
				if (typeof panes.consoleCollapsed === 'boolean') {
					consoleCollapsed = panes.consoleCollapsed;
				}
			}
		} catch {
			/* ignore malformed pane state */
		}

		onResize();

		return () => {
			mq.removeEventListener('change', onResize);
			window.removeEventListener('resize', onResize);
		};
	}

	return {
		get isMobile() {
			return isMobile;
		},
		get mobileTab() {
			return mobileTab;
		},
		set mobileTab(v: MobileTab) {
			mobileTab = v;
		},
		get treeW() {
			return treeW;
		},
		get rightW() {
			return rightW;
		},
		get consoleH() {
			return consoleH;
		},
		get sidebarCollapsed() {
			return sidebarCollapsed;
		},
		get consoleCollapsed() {
			return consoleCollapsed;
		},
		mount,
		toggleSidebar,
		toggleConsole,
		onTreeSplitterDelta,
		onRightSplitterDelta,
		onConsoleSplitterDelta,
		persistPanes
	};
}
