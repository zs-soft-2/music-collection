import {
	COLLECTION_VIEW_DEFAULTS,
	COLLECTION_VIEW_SETTING,
} from './collection-view.setting';

describe('COLLECTION_VIEW_SETTING', () => {
	it('leaves the layout unchosen without a document', () => {
		expect(COLLECTION_VIEW_SETTING.toValue({})).toEqual({
			sort: null,
			group: null,
			view: null,
			glanceOpen: null,
		});
	});

	it('reads a stored layout', () => {
		expect(
			COLLECTION_VIEW_SETTING.toValue({
				sort: 'added',
				group: 'decade',
				view: 'shelf',
				glanceOpen: true,
			})
		).toEqual({
			sort: 'added',
			group: 'decade',
			view: 'shelf',
			glanceOpen: true,
		});
	});

	it('drops an option that no longer exists', () => {
		expect(
			COLLECTION_VIEW_SETTING.toValue({
				sort: 'by-colour',
				group: 'none',
				view: 'grid',
			})
		).toEqual({
			sort: null,
			group: 'none',
			view: 'grid',
			glanceOpen: null,
		});
	});

	it('keeps the figures folded until the collector unfolds them', () => {
		expect(COLLECTION_VIEW_DEFAULTS.glanceOpen).toBe(false);
	});

	it('reads only a yes or a no for the figures', () => {
		expect(
			COLLECTION_VIEW_SETTING.toValue({ glanceOpen: false }).glanceOpen
		).toBe(false);
		expect(
			COLLECTION_VIEW_SETTING.toValue({ glanceOpen: 'yes' }).glanceOpen
		).toBeNull();
	});

	it('writes the figures back with the rest of the layout', () => {
		expect(
			COLLECTION_VIEW_SETTING.toDocument({
				sort: 'artist',
				group: 'artist',
				view: 'grid',
				glanceOpen: true,
			})
		).toEqual({
			sort: 'artist',
			group: 'artist',
			view: 'grid',
			glanceOpen: true,
		});
	});
});
