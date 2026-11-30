import { STATE_LABEL, TYPE_ICON, TYPE_LABEL } from '../format';

export const StateBadge = ({ state }: { state: string }) => <span className={`state state-${state}`}>{STATE_LABEL[state] ?? state}</span>;

export const TypeChip = ({ type, big }: { type: string; big?: boolean }) => (
  <span className={`type type-${type} ${big ? 'big' : ''}`}>
    <span aria-hidden>{TYPE_ICON[type]}</span> {TYPE_LABEL[type] ?? type}
  </span>
);
