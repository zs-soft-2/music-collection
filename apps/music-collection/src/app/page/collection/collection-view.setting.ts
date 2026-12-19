import { UserSetting } from '../../data/user-settings';
import {
	CollectionGroup,
	CollectionSort,
	CollectionView,
	GROUP_OPTIONS,
	SORT_OPTIONS,
	VIEW_OPTIONS,
} from './collection.model';

/** How the collection is laid out; null where the user has not chosen. */
export interface CollectionViewSettings {
	sort: CollectionSort | null;
	group: CollectionGroup | null;
	view: CollectionView | null;
	/** Whether the figures and the goals above the records are unfolded. */
	glanceOpen: boolean | null;
}

/** What the collection shows before anything is chosen. */
export const COLLECTION_VIEW_DEFAULTS: {
	sort: CollectionSort;
	group: CollectionGroup;
	view: CollectionView;
	glanceOpen: boolean;
} = {
	sort: 'artist',
	group: 'none',
	view: 'grid',
	// Folded: the page is for the records, and the figures have a page of
	// their own. Whoever wants them here opens them once and they stay.
	glanceOpen: false,
};

/** A stored value counts only while the option it names still exists. */
function known<T>(options: readonly { value: T }[], value: unknown): T | null {
	return options.some((option) => option.value === value)
		? (value as T)
		: null;
}

export const COLLECTION_VIEW_SETTING: UserSetting<CollectionViewSettings> = {
	id: 'collection-view',
	featureKey: 'collection-view-setting',
	// The key the page used before the setting moved to the account, so what
	// a browser already holds is read rather than thrown away.
	storageKey: 'mc.collection.preferences',
	toValue: (data) => ({
		sort: known(SORT_OPTIONS, data['sort']),
		group: known(GROUP_OPTIONS, data['group']),
		view: known(VIEW_OPTIONS, data['view']),
		glanceOpen:
			typeof data['glanceOpen'] === 'boolean' ? data['glanceOpen'] : null,
	}),
	toDocument: ({ sort, group, view, glanceOpen }) => ({
		sort,
		group,
		view,
		glanceOpen,
	}),
};
