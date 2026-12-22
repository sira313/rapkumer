type Listener = (messageId: number) => void;
const listeners = new Map<number, Set<Listener>>();

export function subscribeMessageEvents(userId: number, listener: Listener) {
	let set = listeners.get(userId);
	if (!set) listeners.set(userId, (set = new Set()));
	set.add(listener);
	return () => {
		set!.delete(listener);
		if (!set!.size) listeners.delete(userId);
	};
}

export function emitMessageEvent(userId: number, messageId: number) {
	listeners.get(userId)?.forEach((listener) => listener(messageId));
}
