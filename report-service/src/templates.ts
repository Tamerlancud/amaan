import type { EventType } from '../../shared/src/index.ts';

/** Plain text templates, one per event type. No AI: just fill in the blanks. */
export const SUMMARY_TEMPLATES: Record<EventType, (zone: string) => string> = {
  FIGHT: (zone) =>
    `The behaviour-detection system flagged a possible physical altercation in the ${zone}. The on-duty staff member attended and confirmed that an altercation took place.`,
  CROWDING: (zone) =>
    `The behaviour-detection system flagged unusual crowding in the ${zone}. The on-duty staff member attended and confirmed that the crowding required intervention.`,
  PERSON_DOWN: (zone) =>
    `The behaviour-detection system flagged a person on the ground in the ${zone}. The on-duty staff member attended and confirmed that a person needed assistance.`,
};

export const TYPE_TITLES: Record<EventType, string> = {
  FIGHT: 'Physical altercation',
  CROWDING: 'Crowding / unsafe gathering',
  PERSON_DOWN: 'Person down / medical',
};
