export type Favorite = {
	id: number;
	userId: number;
	path: string;
	title: string;
	createdAt: string;
	updatedAt: string | null;
};

class FavoritesStore {
	items = $state<Favorite[]>([]);
	initialized = $state(false);
}
export const favoritesStore = new FavoritesStore();
