export enum ProjectType {
  WebApplication = 'Web Application',
  LandingPage = 'Landing Page',
}

export interface PageConfig {
  enabled: boolean;
  brief: string;
}

export interface WebsiteConfig {
  websiteName: string;
  businessType: string;
  designStyle: string;
  primaryColor: string;
  fontPairing: string;
  componentLibrary: string;
  pages: {
    home: PageConfig;
    about: PageConfig;
    services: PageConfig;
    contact: PageConfig;
    blog: PageConfig;
  };
  projectType: ProjectType;
  facebookFunnel: boolean;
  facebookUrl: string;
  backendFeatures: {
    auth: boolean;
    database: boolean;
  };
}

export interface Recommendation {
  websiteName: string;
  businessType: string;
  designStyle: string;
  outline: string;
}

export type SuggestionType = 'websiteName' | 'businessType' | 'designStyle' | 'url';

export interface Suggestion {
  websiteName: string[];
  businessType: string[];
  designStyle: string[];
  url?: string[];
}

export interface GeneratedFile {
  name: string;
  code: string;
}
