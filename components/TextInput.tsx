import React from 'react';

interface TextInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  error?: string;
}

const TextInput: React.FC<TextInputProps> = ({ id, label, value, onChange, placeholder, error }) => {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-300 mb-1">{label}</label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={errorId}
        className={`w-full bg-gray-700 border rounded-md shadow-sm py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 text-sm ${
          error
            ? 'border-red-500 ring-red-500'
            : 'border-gray-600 focus:ring-purple-500 focus:border-purple-500'
        }`}
      />
      {error && <p id={errorId} className="text-red-400 text-xs mt-1" role="alert">{error}</p>}
    </div>
  );
};

export default TextInput;
