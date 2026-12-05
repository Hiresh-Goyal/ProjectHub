import { createContext, useContext } from 'react';

export interface FieldControlProps {
  id: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

/**
 * `Field` publishes the id, invalid state and description ids of its control here. Plain inputs get
 * them by cloning; composite controls (a Radix Select trigger rendered inside a react-hook-form
 * `Controller`) can't be cloned into, so they read this instead and stay labelled.
 */
export const FieldContext = createContext<FieldControlProps | null>(null);

export function useFieldControl() {
  return useContext(FieldContext);
}
