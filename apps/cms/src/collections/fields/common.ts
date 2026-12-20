import type {
  Field,
  TextField,
  NumberField,
  UploadField,
  SelectField,
} from 'payload';

export const text = (name: string, required = false): TextField => ({
  name,
  type: 'text',
  required,
});
export const num = (name: string, defaultValue = 0): NumberField => ({
  name,
  type: 'number',
  defaultValue,
  min: 0,
});
export const media = (name: string, required = false): UploadField => ({
  name,
  type: 'upload',
  relationTo: 'media',
  required,
});
export const select = (
  name: string,
  options: string[],
  defaultValue?: string,
): SelectField => ({
  name,
  type: 'select',
  options,
  defaultValue: defaultValue ?? options[0],
  required: true,
});
export const row = (fields: Field[], className = 'compact-row'): Field => ({
  type: 'row',
  admin: { className },
  fields: fields.map(
    (field) =>
      ({
        ...field,
        admin: { ...field.admin, width: `${100 / fields.length}%` },
      }) as Field,
  ),
});
