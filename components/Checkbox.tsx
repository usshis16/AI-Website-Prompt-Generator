
import React from 'react';

interface CheckboxProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}

const Checkbox: React.FC<CheckboxProps> = ({ id, label, checked, onChange, disabled }) => (
  <div className="flex items-center">
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      className="h-4 w-4 rounded border-gray-500 bg-gray-700 text-purple-600 focus:ring-purple-500 disabled:opacity-50 disabled:cursor-not-allowed"
    />
    <label htmlFor={id} className={`ml-2 block text-sm ${disabled ? 'text-gray-500' : 'text-gray-300'}`}>
      {label}
    </label>
  </div>
);

export default Checkbox;
