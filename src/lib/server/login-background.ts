import { join } from 'node:path';
import { uploadsDir } from '$lib/server/data-dirs';

export const loginBackgroundFilePath = () => join(uploadsDir(), 'login-background');
export const loginBackgroundTypePath = () => join(uploadsDir(), 'login-background.type');
