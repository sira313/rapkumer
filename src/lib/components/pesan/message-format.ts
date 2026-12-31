export function renderMarkdown(value: string) {
	const escaped = value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
	const tokens: string[] = [];
	const tokenPrefix = '__RAPKUMER_TOKEN_';
	const protect = (html: string) => {
		const token = `${tokenPrefix}${tokens.length}__`;
		tokens.push(html);
		return token;
	};
	let result = escaped.replace(
		/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
		(_, label, url) =>
			protect(
				`<a href="${url}" target="_blank" rel="noreferrer noopener" class="link link-primary">${label}</a>`
			)
	);
	result = result
		.replace(
			/^&gt;\s?(.*)$/g,
			'<blockquote class="border-l-4 border-primary/60 pl-2 italic text-base-content/75">$1</blockquote>'
		)
		.replace(/`([^`\n]+)`/g, (_, text) =>
			protect(`<code class="rounded bg-base-300 px-1 py-0.5 text-xs">${text}</code>`)
		)
		.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
		.replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
		.replace(/\+\+([^+\n]+)\+\+/g, '<u>$1</u>')
		.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
	return result.replace(/__RAPKUMER_TOKEN_(\d+)__/g, (_, index) => tokens[Number(index)]);
}

export function composerToMarkdown(element: HTMLElement) {
	const renderNode = (node: Node): string => {
		if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
		if (!(node instanceof HTMLElement)) return Array.from(node.childNodes).map(renderNode).join('');
		const content = Array.from(node.childNodes).map(renderNode).join('');
		switch (node.tagName) {
			case 'BR':
				if (node.hasAttribute('data-caret-sentinel')) return '';
				return '\n';
			case 'STRONG':
			case 'B':
				return `**${content}**`;
			case 'EM':
			case 'I':
				return `*${content}*`;
			case 'U':
				return `++${content}++`;
			case 'A':
				return `[${content}](${node.getAttribute('href') ?? ''})`;
			case 'S':
			case 'STRIKE':
			case 'DEL':
				return `~~${content}~~`;
			case 'PRE':
				return `\`${content.trim()}\``;
			case 'LI':
				return `- ${content.trim()}\n`;
			case 'DIV':
			case 'P':
				return `${content}\n`;
			default:
				return content;
		}
	};

	return Array.from(element.childNodes)
		.map(renderNode)
		.join('')
		.replace(/\r\n?/g, '\n')
		.replace(/\u00a0/g, ' ')
		.replace(/^[ \t]+|[ \t]+$/g, '');
}

export function markdownToComposerHtml(value: string) {
	return value
		.split('\n')
		.map((line) => renderMarkdown(line))
		.join('<br>');
}
