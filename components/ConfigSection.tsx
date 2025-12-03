import React from 'react';
import Icon from './Icon';

interface ConfigSectionProps {
  title: string;
  icon: keyof typeof Icon.library;
  children: React.ReactNode;
  isDisabled?: boolean;
  titleId: string;
}

const ConfigSection: React.FC<ConfigSectionProps> = ({ title, icon, children, isDisabled = false, titleId }) => (
  <section
    aria-labelledby={titleId}
    className={`border border-gray-700/50 rounded-xl transition-opacity duration-300 ${isDisabled ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}
  >
    <h3 id={titleId} className="flex items-center text-md font-semibold px-4 py-3 border-b border-gray-700/50">
      <Icon name={icon} className="h-5 w-5 mr-3 text-purple-400" aria-hidden="true" />
      {title}
    </h3>
    <div className="p-4 space-y-4">
      {children}
    </div>
  </section>
);

export default ConfigSection;
