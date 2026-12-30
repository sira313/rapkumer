export type IncomingMessage = {
	id: number;
	isi: string;
	createdAt: string | Date;
	username?: string | null;
	namaLengkap?: string | null;
	fotoUrl?: string | null;
};

export const messageNotifications = $state<{
	unreadChatCount: number;
	latestIncomingMessage: IncomingMessage | null;
}>({
	unreadChatCount: 0,
	latestIncomingMessage: null
});

export function updateMessageNotifications(payload: {
	unreadChatCount?: number;
	latestIncomingMessage?: IncomingMessage | null;
}) {
	messageNotifications.unreadChatCount = payload.unreadChatCount ?? 0;
	messageNotifications.latestIncomingMessage = payload.latestIncomingMessage ?? null;
}
