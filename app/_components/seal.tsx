import { CheckIcon } from './icons';

export function Seal({ big = false }: { big?: boolean }) {
  return (
    <span className={big ? 'seal seal-big' : 'seal'} role="img" aria-label="Barbero certificado" title="Barbero certificado">
      <CheckIcon />
    </span>
  );
}
