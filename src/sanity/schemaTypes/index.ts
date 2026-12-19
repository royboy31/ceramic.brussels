import type { SchemaTypeDefinition } from 'sanity';

import { localeString, localeText, localeBlock, localeSlug, localeFile } from './objects/localeString';
import { figure } from './objects/figure';
import { seo } from './objects/seo';
import { textStyle } from './objects/textStyle';
import { link } from './objects/link';
import { artwork } from './objects/artwork';
import { navItem, navChild } from './objects/navItem';
import { contentSection, spotlight, video } from './objects/section';
import { pageBuilderTypes } from './objects/pageBuilder';
import {
  keyFigure,
  openingSlot,
  openingDay,
  ticketType,
  accessMode,
  faqItem,
  pressContact,
  editionHighlight,
  editionLead,
  guestInstallation,
  editionFocus,
  editionPublication,
} from './objects/visitor';

import { edition } from './documents/edition';
import { exhibitor } from './documents/exhibitor';
import { artist } from './documents/artist';
import { laureate } from './documents/laureate';
import { award } from './documents/award';
import { person } from './documents/person';
import { newsItem } from './documents/newsItem';
import { page } from './documents/page';
import { pageTemplate } from './documents/pageTemplate';
import { programmeEvent } from './documents/programmeEvent';
import { exhibition } from './documents/exhibition';
import { cityVenue } from './documents/cityVenue';
import { partner } from './documents/partner';
import { pressClip } from './documents/pressClip';
import { story } from './documents/story';
import { homepage } from './documents/homepage';
import { siteSettings } from './documents/siteSettings';
import { navigation } from './documents/navigation';
import { newsletter, newsletterTypes } from './documents/newsletter';

export const objectTypes: SchemaTypeDefinition[] = [
  localeString,
  localeText,
  localeBlock,
  localeSlug,
  localeFile,
  figure,
  seo,
  textStyle,
  link,
  artwork,
  navChild,
  navItem,
  contentSection,
  spotlight,
  video,
  ...pageBuilderTypes,
  keyFigure,
  openingSlot,
  openingDay,
  ticketType,
  accessMode,
  faqItem,
  pressContact,
  // Previous editions (requests #32-#36). All optional, all additive.
  editionHighlight,
  editionLead,
  guestInstallation,
  editionFocus,
  editionPublication,
  // Newsletters (2026-11-25): the blocks of src/newsletter/render.ts.
  ...newsletterTypes,
];

export const documentTypes: SchemaTypeDefinition[] = [
  edition,
  exhibitor,
  artist,
  laureate,
  award,
  person,
  newsItem,
  page,
  pageTemplate,
  programmeEvent,
  exhibition,
  cityVenue,
  partner,
  pressClip,
  story,
  homepage,
  siteSettings,
  navigation,
  newsletter,
];

export const schemaTypes: SchemaTypeDefinition[] = [...objectTypes, ...documentTypes];
