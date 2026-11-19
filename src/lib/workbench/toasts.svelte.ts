export type ToastTone = 'info' | 'success' | 'warn' | 'error';

export interface ToastItem {
	id: number;
	message: string;
	tone: ToastTone;
}

export interface ToastStore {
	readonly items: ToastItem[];
	push(message: string, tone?: ToastTone, durationMs?: number): void;
	dismiss(id: number): void;
}

export function createToastStore(): ToastStore {
	let items = $state<ToastItem[]>([]);
	let seq = 0;

	function dismiss(id: number) {
		const idx = items.findIndex((t) => t.id === id);
		if (idx !== -1) items.splice(idx, 1);
	}

	function push(message: string, tone: ToastTone = 'info', durationMs = 2800) {
		const id = ++seq;
		items.push({ id, message, tone });
		if (items.length > 4) items.splice(0, items.length - 4);
		setTimeout(() => dismiss(id), durationMs);
	}

	return {
		get items() {
			return items;
		},
		push,
		dismiss
	};
}
