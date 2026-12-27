import {defaultProps, WeddingProps} from '../types';

export type DreamWeddsPerson = {name: string; imageUrl?: string};

export type DreamWeddsDetails = {
  source: 'dreamwedds';
  culture: string;
  tradition?: string;
  videoStyle?: string;
  template: string;
  weddingId?: string | number | null;
  title: string;
  bride: DreamWeddsPerson;
  groom: DreamWeddsPerson;
  date: string;
  formattedDate: string;
  event: {
    title: string;
    date: string;
    formattedDate: string;
    imageUrl?: string;
    venue: string;
    city: string;
    address: string;
  };
  banners: string[];
  storyImageUrl?: string;
  closingImageUrl?: string;
};

export type DreamWeddsWeddingProps = WeddingProps & {
  dreamwedds?: DreamWeddsDetails;
};

const fallbackDetails: DreamWeddsDetails = {
  source: 'dreamwedds',
  culture: 'indian',
  template: 'dreamwedds-royal-blush',
  weddingId: null,
  title: 'Aisha & Rohan',
  bride: {name: 'Aisha', imageUrl: ''},
  groom: {name: 'Rohan', imageUrl: ''},
  date: '2026-11-21',
  formattedDate: '21 November 2026',
  event: {
    title: 'Grand Wedding',
    date: '2026-11-21',
    formattedDate: '21 November 2026',
    imageUrl: '',
    venue: 'The Leela Palace',
    city: 'Udaipur',
    address: '',
  },
  banners: [],
  storyImageUrl: '',
  closingImageUrl: '',
};

const formatWeddingDate = (value: string) => {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: /^\d{4}-\d{2}-\d{2}/.test(value) ? 'UTC' : undefined}).format(parsed);
};

const HAS_DATE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\d{4}|\d[/-]\d/i;

/**
 * The main event's date with its start time, or '' when no row is the main event.
 * The create form sends only a clock time ("4:00 PM") for it; AI schedules send the date too.
 */
export const mainEventWhen = (props: WeddingProps): string => {
  const time = props.schedule?.find(event => event.isMain)?.time?.trim();
  if (!time) return '';
  return HAS_DATE.test(time) ? time : [formatWeddingDate(props.eventDate), time].filter(Boolean).join(' · ');
};

export const defaultDreamWeddsProps: DreamWeddsWeddingProps = {
  ...defaultProps,
  fields: {dreamwedds: fallbackDetails},
  dreamwedds: fallbackDetails,
};

export const resolveDreamWeddsDetails = (props: DreamWeddsWeddingProps): DreamWeddsDetails => {
  const nested = props.fields?.dreamwedds;
  const details = (props.dreamwedds ?? (nested && typeof nested === 'object' ? nested : null)) as Partial<DreamWeddsDetails> | null;
  const photos = props.photos ?? [];
  const portraitUrl = (key: 'bridePhotoUrl' | 'groomPhotoUrl') => {
    const value = props.fields?.[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  const eventTitle = typeof props.fields?.eventTitle === 'string' ? props.fields.eventTitle : 'Wedding Celebration';
  if (!details) {
    return {
      ...fallbackDetails,
      title: `${props.couple.partnerOne} & ${props.couple.partnerTwo}`,
      bride: {name: props.couple.partnerOne, imageUrl: portraitUrl('bridePhotoUrl')},
      groom: {name: props.couple.partnerTwo, imageUrl: portraitUrl('groomPhotoUrl')},
      date: props.eventDate,
      formattedDate: formatWeddingDate(props.eventDate),
      event: {
        ...fallbackDetails.event,
        title: eventTitle,
        date: props.eventDate,
        // Never another function's row: a Mehndi date must not pass for the wedding date.
        formattedDate: mainEventWhen(props) || formatWeddingDate(props.eventDate),
        imageUrl: photos[3] || photos[0],
        venue: props.venue.name,
        city: props.venue.city,
      },
      banners: photos,
      storyImageUrl: photos[4] || photos[0],
      closingImageUrl: photos.at(-1) || photos[0],
    };
  }

  return {
    ...fallbackDetails,
    ...details,
    bride: {...fallbackDetails.bride, ...(details.bride ?? {}), name: details.bride?.name || props.couple.partnerOne, imageUrl: details.bride?.imageUrl || portraitUrl('bridePhotoUrl')},
    groom: {...fallbackDetails.groom, ...(details.groom ?? {}), name: details.groom?.name || props.couple.partnerTwo, imageUrl: details.groom?.imageUrl || portraitUrl('groomPhotoUrl')},
    event: {
      ...fallbackDetails.event,
      ...(details.event ?? {}),
      title: details.event?.title || eventTitle,
      formattedDate: details.event?.formattedDate || details.formattedDate || props.eventDate,
      venue: details.event?.venue || props.venue.name,
      city: details.event?.city || props.venue.city,
      imageUrl: details.event?.imageUrl || photos[3] || photos[0],
    },
    banners: Array.isArray(details.banners) && details.banners.some(Boolean) ? details.banners.filter(Boolean) : photos,
    storyImageUrl: details.storyImageUrl || photos[4] || photos[0],
    closingImageUrl: details.closingImageUrl || photos.at(-1) || photos[0],
  };
};
