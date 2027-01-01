import { describe, expect, it } from 'vitest';
import { getPhotoDraft, putPhotoDraft, removePhotoDraft } from '../photoDrafts.js';

describe('unconfirmed photo drafts', () => {
  it('keeps only the current draft in memory and removes it after confirmation', () => {
    const image = new Blob(['demo']);
    putPhotoDraft({ id: 'first' }, image, 'time');
    expect(getPhotoDraft('first').image).toBe(image);
    putPhotoDraft({ id: 'second' }, image, 'later');
    expect(getPhotoDraft('first')).toBeUndefined();
    expect(getPhotoDraft('second').consentAt).toBe('later');
    removePhotoDraft('second');
    expect(getPhotoDraft('second')).toBeUndefined();
  });
});
