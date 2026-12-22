import db from '$lib/server/db';
import { tableAuthSession, tableAuthUser, tablePasswordResetRequest } from '$lib/server/db/schema';
import { and, desc, eq, lt } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import { hashPassword } from '$lib/server/auth';
import { validatePasswordStrength } from '$lib/server/password-policy';
import { clearLoginAttempts } from '$lib/server/login-guard';
import { isAdminUser } from '../pengguna/permissions';

export async function load() {
	const { locals } = getRequestEvent();
	if (!isAdminUser(locals.user)) throw redirect(303, '/forbidden?required=admin');
	const now = new Date().toISOString();
	await db
		.update(tablePasswordResetRequest)
		.set({ status: 'expired', updatedAt: now })
		.where(
			and(
				eq(tablePasswordResetRequest.status, 'pending'),
				// SQLite compares ISO timestamps lexicographically.
				lt(tablePasswordResetRequest.expiresAt, now)
			)
		);
	const requests = await db
		.select()
		.from(tablePasswordResetRequest)
		.where(eq(tablePasswordResetRequest.status, 'pending'))
		.orderBy(desc(tablePasswordResetRequest.createdAt));
	return { meta: { title: 'Permohonan reset kata sandi' }, requests };
}

export const actions = {
	reset: async ({ request, locals }) => {
		if (!isAdminUser(locals.user)) throw redirect(303, '/forbidden?required=admin');
		const form = await request.formData();
		const requestId = Number(form.get('requestId'));
		const password = String(form.get('password') ?? '');
		if (!Number.isInteger(requestId) || requestId <= 0 || !password) {
			return fail(400, { message: 'Permohonan dan kata sandi baru wajib diisi.' });
		}
		const passwordError = validatePasswordStrength(password);
		if (passwordError) return fail(400, { message: passwordError });
		const [item] = await db
			.select({ id: tablePasswordResetRequest.id, userId: tablePasswordResetRequest.authUserId })
			.from(tablePasswordResetRequest)
			.where(
				and(
					eq(tablePasswordResetRequest.id, requestId),
					eq(tablePasswordResetRequest.status, 'pending')
				)
			)
			.limit(1);
		if (!item?.userId) return fail(404, { message: 'Permohonan tidak tersedia.' });
		const { hash, salt } = hashPassword(password);
		const now = new Date().toISOString();
		await db.transaction(async (tx) => {
			await tx
				.update(tableAuthUser)
				.set({
					passwordHash: hash,
					passwordSalt: salt,
					passwordUpdatedAt: now,
					// The admin has already assigned a new password. Requiring another
					// change would make the reset flow loop through /pengaturan.
					mustChangePassword: false
				})
				.where(eq(tableAuthUser.id, item.userId!));
			await tx.delete(tableAuthSession).where(eq(tableAuthSession.userId, item.userId!));
			await tx
				.update(tablePasswordResetRequest)
				.set({ status: 'approved', resolvedAt: now, resolvedBy: locals.user!.id, updatedAt: now })
				.where(eq(tablePasswordResetRequest.id, requestId));
		});
		await clearLoginAttempts(
			(
				await db
					.select({ username: tableAuthUser.usernameNormalized })
					.from(tableAuthUser)
					.where(eq(tableAuthUser.id, item.userId))
					.limit(1)
			)[0]?.username ?? null
		);
		return { success: true, message: 'Kata sandi direset dan permohonan ditandai selesai.' };
	},
	reject: async ({ request, locals }) => {
		if (!isAdminUser(locals.user)) throw redirect(303, '/forbidden?required=admin');
		const id = Number((await request.formData()).get('requestId'));
		if (!id) return fail(400, { message: 'Permohonan tidak valid.' });
		await db
			.update(tablePasswordResetRequest)
			.set({
				status: 'rejected',
				resolvedAt: new Date().toISOString(),
				resolvedBy: locals.user!.id
			})
			.where(
				and(eq(tablePasswordResetRequest.id, id), eq(tablePasswordResetRequest.status, 'pending'))
			);
		return { success: true };
	}
};
