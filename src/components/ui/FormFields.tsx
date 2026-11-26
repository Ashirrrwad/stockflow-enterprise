import React from 'react';

interface BaseFieldProps {
  label: string;
  id: string;
  error?: string;
  required?: boolean;
  hint?: string;
}

interface TextInputProps
  extends BaseFieldProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> {}

export const TextInput: React.FC<TextInputProps> = ({
  label,
  id,
  error,
  required,
  hint,
  className = '',
  ...rest
}) => (
  <div className="flex flex-col gap-1">
    <label htmlFor={id} className="text-xs font-medium text-slate-700">
      {label}
      {required && <span className="text-red-600 ml-0.5">*</span>}
    </label>
    <input
      id={id}
      className={`w-full px-3 py-2 text-sm bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 ${
        error ? 'border-red-400' : 'border-slate-300'
      } ${className}`}
      {...rest}
    />
    {error ? (
      <span className="text-xs text-red-600">{error}</span>
    ) : hint ? (
      <span className="text-xs text-slate-500">{hint}</span>
    ) : null}
  </div>
);

interface SelectInputProps
  extends BaseFieldProps,
    Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  options: Array<{ value: string; label: string }>;
}

export const SelectInput: React.FC<SelectInputProps> = ({
  label,
  id,
  error,
  required,
  options,
  className = '',
  ...rest
}) => (
  <div className="flex flex-col gap-1">
    <label htmlFor={id} className="text-xs font-medium text-slate-700">
      {label}
      {required && <span className="text-red-600 ml-0.5">*</span>}
    </label>
    <select
      id={id}
      className={`w-full px-3 py-2 text-sm bg-white border rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 ${
        error ? 'border-red-400' : 'border-slate-300'
      } ${className}`}
      {...rest}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
    {error && <span className="text-xs text-red-600">{error}</span>}
  </div>
);

interface TextareaInputProps
  extends BaseFieldProps,
    Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {}

export const TextareaInput: React.FC<TextareaInputProps> = ({
  label,
  id,
  error,
  required,
  className = '',
  ...rest
}) => (
  <div className="flex flex-col gap-1">
    <label htmlFor={id} className="text-xs font-medium text-slate-700">
      {label}
      {required && <span className="text-red-600 ml-0.5">*</span>}
    </label>
    <textarea
      id={id}
      rows={3}
      className={`w-full px-3 py-2 text-sm bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 ${
        error ? 'border-red-400' : 'border-slate-300'
      } ${className}`}
      {...rest}
    />
    {error && <span className="text-xs text-red-600">{error}</span>}
  </div>
);

interface CheckboxFieldProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export const CheckboxField: React.FC<CheckboxFieldProps> = ({
  id,
  label,
  description,
  checked,
  onChange,
}) => (
  <label
    htmlFor={id}
    className="flex items-start gap-2.5 p-2.5 rounded-md border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50"
  >
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
    />
    <span className="flex flex-col">
      <span className="text-sm font-medium text-slate-800">{label}</span>
      {description && <span className="text-xs text-slate-500">{description}</span>}
    </span>
  </label>
);
