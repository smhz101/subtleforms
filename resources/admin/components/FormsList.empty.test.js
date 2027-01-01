import { formsEmptyState } from './formsEmptyState';

describe('formsEmptyState (QA-19)', () => {
  it('keeps the search message ahead of the tab', () => {
    const state = formsEmptyState('invoice', 'trash');
    expect(state.title).toBe('No forms in the Trash match "invoice"');
    expect(state.showClear).toBe(true);
    expect(state.showSearchAll).toBe(true);
    expect(formsEmptyState('invoice', 'all').showSearchAll).toBe(false);
    expect(state.text).toBe('Try a different name, or clear the search.');
    expect(state.showCreate).toBe(false);
  });

  it('uses a different message for trash, draft, published, and an empty All list', () => {
    const trash = formsEmptyState('', 'trash');
    const draft = formsEmptyState('', 'draft');
    const published = formsEmptyState('', 'published');
    const all = formsEmptyState('', 'all');

    expect(trash.title).toBe('The Trash is empty');
    expect(draft.title).toBe('No draft forms');
    expect(published.title).toBe('No published forms');
    expect(all.title).toBe('Make your first form');
    expect(all.showCreate).toBe(true);
    expect(trash.showCreate).toBe(false);
    expect(draft.showCreate).toBe(false);
    expect(published.showCreate).toBe(false);

    const archived = formsEmptyState('', 'archived');
    expect(archived.title).toBe('No archived forms');

    const titles = [archived.title, trash.title, draft.title, published.title, all.title];
    expect(new Set(titles).size).toBe(5);
  });
});
