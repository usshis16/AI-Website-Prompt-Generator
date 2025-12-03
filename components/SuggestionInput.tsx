
import React, { useState, useRef, useEffect } from 'react';
import Icon from './Icon';

interface SuggestionInputProps {
    id: string;
    label: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    suggestions: string[];
    onSuggestionSelect: (suggestion: string) => void;
    onGetSuggestions: () => void;
    isLoading: boolean;
    error?: string;
}

const SuggestionInput: React.FC<SuggestionInputProps> = ({ id, label, value, onChange, suggestions, onSuggestionSelect, onGetSuggestions, isLoading, error }) => {
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const listboxId = `${id}-suggestions`;
    const errorId = error ? `${id}-error` : undefined;

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [wrapperRef]);
    
    useEffect(() => {
        if(suggestions.length > 0) {
            setShowSuggestions(true);
            setActiveIndex(-1); // Reset active index when new suggestions arrive
        }
    }, [suggestions]);

    const handleSelect = (suggestion: string) => {
        onSuggestionSelect(suggestion);
        setShowSuggestions(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!showSuggestions || suggestions.length === 0) return;

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setActiveIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0));
                break;
            case 'ArrowUp':
                e.preventDefault();
                setActiveIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1));
                break;
            case 'Enter':
                e.preventDefault();
                if (activeIndex >= 0) {
                    handleSelect(suggestions[activeIndex]);
                }
                break;
            case 'Escape':
                setShowSuggestions(false);
                break;
        }
    };
    
    useEffect(() => {
        if (activeIndex >= 0) {
            const activeElement = document.getElementById(`${listboxId}-${activeIndex}`);
            activeElement?.scrollIntoView({ block: 'nearest' });
        }
    }, [activeIndex, listboxId]);

    return (
        <div className="relative" ref={wrapperRef}>
            <label htmlFor={id} className="block text-sm font-medium text-gray-300 mb-1">{label}</label>
            <div className="relative">
                <input
                    id={id}
                    type="text"
                    value={value}
                    onChange={onChange}
                    onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                    onKeyDown={handleKeyDown}
                    className={`w-full bg-gray-700 border rounded-md shadow-sm py-2 px-3 pr-10 text-gray-100 focus:outline-none focus:ring-2 text-sm ${
                        error ? 'border-red-500 ring-red-500' : 'border-gray-600 focus:ring-purple-500 focus:border-purple-500'
                    }`}
                    role="combobox"
                    aria-expanded={showSuggestions}
                    aria-controls={listboxId}
                    aria-autocomplete="list"
                    aria-invalid={!!error}
                    aria-describedby={errorId}
                    aria-activedescendant={activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
                />
                <button
                    type="button"
                    onClick={onGetSuggestions}
                    disabled={isLoading}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-purple-400 disabled:cursor-wait"
                    aria-label={`Get AI suggestions for ${label}`}
                    aria-busy={isLoading}
                >
                    {isLoading ? (
                        <Icon name="spinner" className="h-5 w-5 animate-spin"/>
                    ) : (
                        <Icon name="wand" className="h-5 w-5" />
                    )}
                </button>
            </div>
            {showSuggestions && suggestions.length > 0 && (
                <ul
                    id={listboxId}
                    role="listbox"
                    aria-label={`${label} suggestions`}
                    className="absolute z-10 w-full mt-1 bg-gray-700 border border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto"
                >
                    {suggestions.map((suggestion, index) => (
                        <li
                            key={index}
                            id={`${listboxId}-${index}`}
                            onClick={() => handleSelect(suggestion)}
                            onMouseOver={() => setActiveIndex(index)}
                            role="option"
                            aria-selected={activeIndex === index}
                            className={`text-gray-200 cursor-pointer select-none relative py-2 pl-3 pr-9 text-sm ${activeIndex === index ? 'bg-purple-600/50' : 'hover:bg-purple-600/30'}`}
                        >
                            <span className="block truncate">{suggestion}</span>
                        </li>
                    ))}
                </ul>
            )}
            {error && <p id={errorId} className="text-red-400 text-xs mt-1" role="alert">{error}</p>}
        </div>
    );
};

export default SuggestionInput;
