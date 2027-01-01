import { describe, expect, it } from 'vitest';
import { searchDrugs } from '../search.js';

const drugs = [{ brand: 'TestBrand', aliases: ['tb plus'], salts: [{ salt: 'TestDrugA' }] }];

describe('medicine search', () => {
  it('finds by brand, alias and ingredient', () => {
    for (const query of ['testbr', 'TB-Plus', 'testdruga']) expect(searchDrugs(query, drugs)).toHaveLength(1);
  });
  it('returns nothing for empty or unknown text', () => {
    expect(searchDrugs(' ', drugs)).toEqual([]);
    expect(searchDrugs('zzz', drugs)).toEqual([]);
  });
});
