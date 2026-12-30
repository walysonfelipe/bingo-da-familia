/** Só depois do primeiro toque; antes disso o navegador recusa. */
export const vibrar = (ritmo: number | number[]) => navigator.userActivation?.hasBeenActive && navigator.vibrate?.(ritmo);
