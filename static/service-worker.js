const CACHE_NAME = 'rapkumer-static-v1';
const STATIC_PATTERN = /\.(js|css|woff2?|ttf|eot)(\?.*)?$/;

self.addEventListener('install', () => {
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
			)
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;

	if (STATIC_PATTERN.test(request.url)) {
		event.respondWith(
			caches.open(CACHE_NAME).then(async (cache) => {
				const cached = await cache.match(request);
				const fetchPromise = fetch(request)
					.then((response) => {
						if (response.ok) cache.put(request, response.clone());
						return response;
					})
					.catch(() => cached || new Response('', { status: 504, statusText: 'Offline' }));
				return cached || fetchPromise;
			})
		);
	}
});

self.addEventListener('push', (event) => {
	if (!event.data) return;
	const payload = event.data.json();
	const messageBody = String(payload.body || 'Media baru')
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean)
		.slice(0, 2)
		.join('\n');
	const senderName = String(payload.senderName || '').trim();
	const notificationBody = senderName ? `${messageBody}\n\n${senderName}` : messageBody;
	event.waitUntil(
		Promise.all([
			makeRoundIcon(payload.senderPhotoUrl),
			self.clients
				.matchAll({ type: 'window', includeUncontrolled: true })
				.then((clients) =>
					clients.forEach((client) =>
						client.postMessage({ type: 'message:new', messageId: payload.messageId })
					)
				)
		]).then(([icon]) =>
			self.registration.showNotification('Pesan baru', {
				body: notificationBody,
				icon: icon || '/logo.png',
				badge: '/favicon.png',
				tag: `pesan-${payload.messageId || Date.now()}`,
				renotify: false,
				dir: 'auto',
				lang: 'id-ID',
				data: {
					url: payload.url || '/',
					senderName,
					messageId: payload.messageId,
					conversationUserId: payload.conversationUserId
				}
			})
		)
	);
});

async function makeRoundIcon(url) {
	if (!url || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined')
		return null;
	try {
		const response = await fetch(url);
		if (!response.ok) return null;
		const image = await createImageBitmap(await response.blob());
		const size = Math.min(image.width, image.height);
		const canvas = new OffscreenCanvas(size, size);
		const context = canvas.getContext('2d');
		if (!context) return null;
		context.beginPath();
		context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
		context.clip();
		context.drawImage(image, (size - image.width) / 2, (size - image.height) / 2);
		const blob = await canvas.convertToBlob({ type: 'image/png' });
		const bytes = new Uint8Array(await blob.arrayBuffer());
		let binary = '';
		for (const byte of bytes) binary += String.fromCharCode(byte);
		return `data:image/png;base64,${btoa(binary)}`;
	} catch {
		return null;
	}
}

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	event.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
			const data = event.notification.data || {};
			const client = clients.find((item) => new URL(item.url).origin === self.location.origin);
			if (client) {
				return client.focus().then(() => {
					client.postMessage({
						type: 'message:open-conversation',
						userId: data.conversationUserId
					});
				});
			}
			const targetUrl = new URL(data.url || '/', self.location.origin);
			if (data.conversationUserId)
				targetUrl.searchParams.set('openConversation', String(data.conversationUserId));
			return self.clients.openWindow(targetUrl.href);
		})
	);
});
