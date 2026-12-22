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
	event.waitUntil(
		Promise.all([
			self.registration.showNotification('Pesan baru', {
				body: payload.body,
				tag: `pesan-${payload.messageId}`,
				data: { url: payload.url || '/pesan' }
			}),
			self.clients
				.matchAll({ type: 'window', includeUncontrolled: true })
				.then((clients) =>
					clients.forEach((client) =>
						client.postMessage({ type: 'message:new', messageId: payload.messageId })
					)
				)
		])
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	event.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
			const url = event.notification.data?.url || '/pesan';
			const client = clients[0];
			return client
				? client.focus().then(() => client.navigate(url))
				: self.clients.openWindow(url);
		})
	);
});
