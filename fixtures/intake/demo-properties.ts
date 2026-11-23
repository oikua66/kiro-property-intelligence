import type { IntakeSourceInput } from '../../modules/property-intake/types';

/**
 * Two prepared demo properties. FICTIONAL: invented addresses, prices, documents and people.
 * Written for this project (no third-party listing text or media). Facts differ on purpose so the analysis differs.
 */
export const DEMO_APARTMENT: IntakeSourceInput[] = [
  {
    id: 'listing', kind: 'listing_text', lang: 'sr', label: 'Listing text (fictional)',
    text: 'Prodaje se stan u stambenoj zgradi, Novi Sad, Liman. 58 m2, 2 sobe, 5. sprat od 5, zgrada bez lifta, izgrađena 1978. ' +
      'Centralno grejanje, PVC stolarija, terasa. Stan je kompletno renoviran, nema vlage. Cena 89.000 EUR.',
  },
  {
    id: 'agent-fields', kind: 'structured', label: 'Agent listing fields (fictional)',
    fields: { type: 'apartment', country: 'Serbia', city: 'Novi Sad', area_m2: 58, rooms: 3, unit_floor: 5, building_floors: 5, asking_price_eur: 89000 },
  },
  {
    id: 'register', kind: 'official_record', lang: 'sr', label: 'Property register extract (fictional)',
    text: 'List nepokretnosti (izvod, fiktivan): stan br. 12, površina 54 m2. Uknjiženo.',
  },
  {
    id: 'seller', kind: 'seller_statement', lang: 'sr', label: 'Seller message (fictional)',
    text: 'Upravnik zgrade postoji. Grejanje je centralno grejanje.',
  },
];

export const DEMO_HOUSE: IntakeSourceInput[] = [
  {
    id: 'listing', kind: 'listing_text', lang: 'en', label: 'Listing text (fictional)',
    text: 'Detached two-storey family house in Kragujevac, 160 m2 living area on a 450 m2 plot. Built in 1998. ' +
      'Gas boiler heating, tiled roof, new roof in 2015. Basement and garage. City water, septic tank. ' +
      'No dampness, never leaked. Price 135,000 EUR.',
  },
  {
    id: 'agent-fields', kind: 'structured', label: 'Agent listing fields (fictional)',
    fields: { type: 'house', country: 'Serbia', city: 'Kragujevac', area_m2: 160, plot_m2: 450, asking_price_eur: 135000 },
  },
  {
    id: 'register', kind: 'official_record', lang: 'en', label: 'Cadastre extract (fictional)',
    text: 'Cadastre extract (fictional): family house, area 142 m2, plot 450 m2. Registered.',
  },
  {
    id: 'seller', kind: 'seller_statement', lang: 'en', label: 'Seller message (fictional)',
    text: 'The roof was replaced in 2009, the gutters later. The house has three-phase electricity.',
  },
  {
    id: 'listing-url', kind: 'url', label: 'Listing link (not fetched)', reference: 'https://listing.example.invalid/house-kg-160',
  },
];

export const DEMO_FIXTURES = { apartment: DEMO_APARTMENT, house: DEMO_HOUSE } as const;
export type DemoFixtureId = keyof typeof DEMO_FIXTURES;
