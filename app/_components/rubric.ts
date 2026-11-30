import type { Criterion } from '@/lib/domain/certification';

export const RUBRIC: readonly { key: Criterion; label: string; description: string; levels: [string, string, string] }[] = [
  { key: 'technique', label: 'Técnica', description: 'Degradados, líneas y simetría.', levels: ['Saltos visibles', 'Limpio', 'Impecable de cerca'] },
  { key: 'variety', label: 'Variedad', description: 'Estilos, tipos de pelo y barba.', levels: ['Un solo estilo', '2 a 3 estilos', '4 o más estilos'] },
  { key: 'finish', label: 'Terminación', description: 'Contornos, nuca y barba.', levels: ['Descuidada', 'Correcta', 'Detallista'] },
  { key: 'presentation', label: 'Presentación', description: 'Luz, foco y ángulos de las fotos.', levels: ['No se ve el trabajo', 'Se ve', 'Frente, perfil y nuca'] },
];
