import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import {
	YoutubeVideoPickerComponent,
	YoutubeVideoPickerRow,
} from './youtube-video-picker.component';

const row = (
	id: string,
	overrides: Partial<YoutubeVideoPickerRow> = {}
): YoutubeVideoPickerRow => ({
	id,
	title: `Video ${id}`,
	channel: 'Opeth',
	thumbnailUrl: null,
	durationSec: 253,
	year: 2001,
	alreadyIn: false,
	...overrides,
});

const ROWS = [
	row('aaaaaaaaaaa'),
	row('bbbbbbbbbbb', { alreadyIn: true }),
	row('ccccccccccc', { durationSec: 3723, year: null }),
];

describe('YoutubeVideoPickerComponent (AC-4, AC-5)', () => {
	let fixture: ComponentFixture<YoutubeVideoPickerComponent>;
	let component: YoutubeVideoPickerComponent;
	let confirmed: string[][];

	function render(inputs: Partial<Record<string, unknown>> = {}): void {
		fixture.componentRef.setInput('visible', true);
		fixture.componentRef.setInput('rows', ROWS);
		fixture.componentRef.setInput('query', 'Opeth Orchid');

		for (const [name, value] of Object.entries(inputs)) {
			fixture.componentRef.setInput(name, value);
		}

		fixture.detectChanges();
	}

	const text = (): string =>
		(document.body.textContent ?? '').replace(/\s+/g, ' ');
	const rowElements = (): HTMLElement[] =>
		Array.from(document.body.querySelectorAll('[data-video-row]'));

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [YoutubeVideoPickerComponent],
			providers: [provideI18nTesting(), provideNoopAnimations()],
		}).compileComponents();

		fixture = TestBed.createComponent(YoutubeVideoPickerComponent);
		component = fixture.componentInstance;
		confirmed = [];
		component.confirm.subscribe((ids) => confirmed.push(ids));
	});

	afterEach(() => fixture.destroy());

	it('a találatokat címmel, csatornával, hosszal és évvel mutatja, a meglévőt jelölve', () => {
		render();

		expect(text()).toContain('Videos: Opeth Orchid');
		expect(rowElements()).toHaveLength(3);
		expect(rowElements()[0].textContent).toContain('Video aaaaaaaaaaa');
		expect(rowElements()[0].textContent).toContain('Opeth');
		expect(rowElements()[0].textContent).toContain('4:13');
		expect(rowElements()[0].textContent).toContain('2001');
		expect(rowElements()[2].textContent).toContain('1:02:03');
		expect(rowElements()[1].classList).toContain('is-disabled');
		expect(rowElements()[1].textContent).toContain('already in the list');
	});

	it('a bélyegkép az i.ytimg.com-ról jön, a link új lapon a videót nyitja', () => {
		render();

		const first = rowElements()[0];

		expect(first.querySelector('img')?.getAttribute('src')).toBe(
			'https://i.ytimg.com/vi/aaaaaaaaaaa/mqdefault.jpg'
		);
		const link = first.querySelector('a');

		expect(link?.getAttribute('href')).toBe(
			'https://www.youtube.com/watch?v=aaaaaaaaaaa'
		);
		expect(link?.getAttribute('target')).toBe('_blank');
	});

	it('többválasztós módban több is kijelölhető, a meglévő nem; a sorrend a soroké', () => {
		render({ mode: 'multi' });

		component.toggle(ROWS[2]);
		component.toggle(ROWS[1]);
		component.toggle(ROWS[0]);
		fixture.detectChanges();

		expect(text()).toContain('Add (2)');

		component.submit();

		expect(confirmed).toEqual([['aaaaaaaaaaa', 'ccccccccccc']]);
	});

	it('a második kattintás leveszi a jelölést', () => {
		render({ mode: 'multi' });

		component.toggle(ROWS[0]);
		component.toggle(ROWS[0]);
		component.submit();

		expect(component.chosenCount()).toBe(0);
		expect(confirmed).toEqual([]);
	});

	it('egyválasztós módban az utolsó választás marad', () => {
		render({ mode: 'single' });

		component.toggle(ROWS[0]);
		component.toggle(ROWS[2]);
		fixture.detectChanges();

		expect(text()).toContain('Use this');

		component.submit();

		expect(confirmed).toEqual([['ccccccccccc']]);
	});

	it('új találati lista üres jelöléssel indul', () => {
		render();
		component.toggle(ROWS[0]);

		fixture.componentRef.setInput('rows', [row('ddddddddddd')]);
		fixture.detectChanges();

		expect(component.chosenCount()).toBe(0);
	});

	it('töltés közben helyőrző sorokat mutat, üzenetnél az üzenetet', () => {
		render({ loading: true });

		expect(document.body.querySelector('[aria-busy="true"]')).not.toBeNull();
		expect(rowElements()).toHaveLength(0);

		render({ loading: false, message: 'ui.youtubeVideoPicker.none' });

		expect(text()).toContain('No results on YouTube.');
		expect(rowElements()).toHaveLength(0);
	});

	it('a bezárás dismiss-t ad', () => {
		const cancel = jest.fn();

		component.dismiss.subscribe(cancel);
		render();
		component.close();

		expect(cancel).toHaveBeenCalled();
	});
});
