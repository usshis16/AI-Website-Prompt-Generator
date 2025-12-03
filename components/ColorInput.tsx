import React from 'react';

interface ColorInputProps {
    id: string;
    label: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const ColorInput: React.FC<ColorInputProps> = ({ id, label, value, onChange }) => (
    <div>
        <label htmlFor={id} className="block text-sm font-medium text-gray-300 mb-1">{label}</label>
        <div className="relative">
            <input
                id={id}
                type="text"
                value={value}
                onChange={onChange}
                className="w-full bg-gray-700 border border-gray-600 rounded-md shadow-sm py-2 px-3 pl-10 text-gray-100 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-sm"
                aria-label={`${label} hex value`}
            />
            <div className="absolute inset-y-0 left-0 flex items-center pl-2">
                <input
                    type="color"
                    value={value}
                    onChange={onChange}
                    className="h-6 w-6 rounded border-gray-600 cursor-pointer"
                    style={{ backgroundColor: value }}
                    aria-label={`Select ${label}`}
                    tabIndex={-1}
                />
            </div>
        </div>
    </div>
);

export default ColorInput;
