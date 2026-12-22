import { subscribeMessageEvents } from '$lib/server/message-events';

export async function GET({ locals }) {
	if (!locals.user) return new Response('Unauthorized', { status: 401 });
	const encoder = new TextEncoder();
	let close: (() => void) | undefined;
	let heartbeat: ReturnType<typeof setInterval> | undefined;
	const stream = new ReadableStream({
		start(controller) {
			controller.enqueue(encoder.encode(': connected\n\n'));
			heartbeat = setInterval(() => controller.enqueue(encoder.encode(': keep-alive\n\n')), 25_000);
			const send = (messageId: number) =>
				controller.enqueue(
					encoder.encode(`event: message:new\ndata: ${JSON.stringify({ messageId })}\n\n`)
				);
			close = subscribeMessageEvents(locals.user!.id, send);
		},
		cancel() {
			close?.();
			if (heartbeat) clearInterval(heartbeat);
		}
	});
	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-cache',
			connection: 'keep-alive'
		}
	});
}
