import React, { useState, useCallback, useEffect, useRef } from 'react';
import { GoogleGenAI, Type, Modality } from "@google/genai";
import JSZip from 'jszip';
import type { WebsiteConfig, Recommendation, Suggestion, SuggestionType, GeneratedFile } from './types';
import { ProjectType } from './types';
import ConfigSection from './components/ConfigSection';
import Checkbox from './components/Checkbox';
import Icon from './components/Icon';
import SuggestionInput from './components/SuggestionInput';
import TextInput from './components/TextInput';
import SelectInput from './components/SelectInput';
import ColorInput from './components/ColorInput';

const fontPairings = ["Montserrat & Lato", "Playfair Display & Source Sans Pro", "Roboto & Roboto Slab", "Oswald & Noto Sans"];
const componentLibraries = ["None (Default Tailwind)", "Shadcn/UI", "NextUI", "Material-UI"];

const initialConfig: WebsiteConfig = {
  websiteName: 'EdSkill Nexus',
  businessType: 'An Integrated Youth Empowerment Ecosystem',
  designStyle: 'Modern, professional, and trustworthy',
  primaryColor: '#6D28D9',
  fontPairing: 'Montserrat & Lato',
  componentLibrary: 'None (Default Tailwind)',
  pages: {
    home: { enabled: true, brief: '' },
    about: { enabled: true, brief: '' },
    services: { enabled: true, brief: '' },
    contact: { enabled: true, brief: '' },
    blog: { enabled: false, brief: '' },
  },
  projectType: ProjectType.WebApplication,
  facebookFunnel: false,
  facebookUrl: '',
  backendFeatures: {
    auth: false,
    database: false,
  }
};

const App: React.FC = () => {
  const [config, setConfig] = useState<WebsiteConfig>(() => {
    try {
      const savedConfig = localStorage.getItem('websiteConfig');
      return savedConfig ? JSON.parse(savedConfig) : initialConfig;
    } catch (error) {
      console.error("Failed to parse config from localStorage", error);
      return initialConfig;
    }
  });
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [isPromptCopied, setIsPromptCopied] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [showRecsModal, setShowRecsModal] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion>({ websiteName: [], businessType: [], designStyle: [], url: [] });
  const [suggestionLoading, setSuggestionLoading] = useState<Partial<Record<SuggestionType, boolean>>>({});
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{ [key: string]: string }>({});
  const [liveRegionMessage, setLiveRegionMessage] = useState('');
  const [analysisStep, setAnalysisStep] = useState<'url' | 'content'>('url');
  const [urlToAnalyze, setUrlToAnalyze] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [isAnalyzingUrl, setIsAnalyzingUrl] = useState(false);
  const [isFetchingData, setIsFetchingData] = useState(false);
  const [wireframeImage, setWireframeImage] = useState<string | null>(null);
  const [isGeneratingWireframe, setIsGeneratingWireframe] = useState(false);
  const [isBuildingCode, setIsBuildingCode] = useState(false);
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([]);
  const [activeTab, setActiveTab] = useState<'prompt' | 'code'>('prompt');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);


  const recsModalRef = useRef<HTMLDivElement>(null);
  const reviewModalRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('websiteConfig', JSON.stringify(config));
    } catch (error) {
      console.error("Failed to save config to localStorage", error);
    }
  }, [config]);

  const validateConfig = useCallback((currentConfig: WebsiteConfig) => {
    const errors: { [key: string]: string } = {};
    if (!currentConfig.websiteName.trim()) {
      errors.websiteName = 'Website Name is required.';
    }
    if (currentConfig.facebookFunnel && currentConfig.facebookUrl) {
      try {
        new URL(currentConfig.facebookUrl);
      } catch (_) {
        errors.facebookUrl = 'Please enter a valid URL.';
      }
    } else if (currentConfig.facebookFunnel && !currentConfig.facebookUrl) {
        errors.facebookUrl = 'Facebook Page URL is required when funnel is enabled.';
    }
    setValidationErrors(errors);
  }, []);

  useEffect(() => {
    validateConfig(config);
  }, [config, validateConfig]);

  const isFormInvalid = Object.keys(validationErrors).length > 0;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
  };
  
  const handlePageBriefChange = (page: keyof WebsiteConfig['pages'], brief: string) => {
    setConfig(prev => ({
      ...prev,
      pages: {
        ...prev.pages,
        [page as keyof typeof config.pages]: { ...prev.pages[page as keyof typeof config.pages], brief }
      }
    }));
  };

  const handleCheckboxChange = (name: keyof WebsiteConfig['pages'] | keyof WebsiteConfig['backendFeatures'] | 'facebookFunnel') => {
    if (name in config.pages) {
      const pageKey = name as keyof WebsiteConfig['pages'];
      setConfig(prev => ({
        ...prev,
        pages: { ...prev.pages, [pageKey]: { ...prev.pages[pageKey], enabled: !prev.pages[pageKey].enabled } }
      }));
    } else if (name in config.backendFeatures) {
      const featureKey = name as keyof WebsiteConfig['backendFeatures'];
      setConfig(prev => ({
        ...prev,
        backendFeatures: { ...prev.backendFeatures, [featureKey]: !prev.backendFeatures[featureKey] }
      }));
    } else {
        const isEnabling = !config.facebookFunnel;
        setConfig(prev => ({ ...prev, [name]: isEnabling, facebookUrl: isEnabling ? prev.facebookUrl : '' }));
    }
  };

  const handleProjectTypeChange = (type: ProjectType) => {
    setConfig(prev => {
      const newConfig = { ...prev, projectType: type };
      if (type === ProjectType.LandingPage) {
        newConfig.pages = Object.keys(prev.pages).reduce((acc, page) => {
          const key = page as keyof typeof prev.pages;
          acc[key] = { ...prev.pages[key], enabled: page === 'home' };
          return acc;
        }, {} as WebsiteConfig['pages']);
        newConfig.facebookFunnel = false;
        newConfig.facebookUrl = '';
      } else {
        // Re-enable default pages when switching back to Web Application
        newConfig.pages = { ...initialConfig.pages };
      }
      return newConfig;
    });
  };

  const generatePrompt = useCallback(() => {
    const pagesOrSections = (Object.keys(config.pages) as Array<keyof typeof config.pages>)
      .filter(p => config.pages[p].enabled);

    let pagesOrSectionsPrompt: string;

    if (config.projectType === ProjectType.LandingPage) {
      pagesOrSectionsPrompt = `- This is a single, scrollable landing page. Create sections for the following, all on the same page with smooth-scroll navigation:\n${pagesOrSections
        .map(page => `  - **${String(page).charAt(0).toUpperCase() + String(page).slice(1)} Section:** ${config.pages[page as keyof typeof config.pages].brief || `A standard ${String(page)} section.`}`)
        .join('\n')}`;
    } else {
      pagesOrSectionsPrompt = `Create the following pages:\n${pagesOrSections
        .map(page => `  - **${String(page).charAt(0).toUpperCase() + String(page).slice(1)} Page:** ${config.pages[page as keyof typeof config.pages].brief || `A standard ${String(page)} page.`}`)
        .join('\n')}`;
    }
    
    let prompt = `Generate a detailed developer prompt to create a ${config.projectType}.

**Project Details:**
- **Website Name:** "${config.websiteName}"
- **Business Type/Domain:** "${config.businessType}"

**Design & Aesthetics:**
- **Core Design Style:** "${config.designStyle}"
- **Primary Color:** "${config.primaryColor}"
- **Typography:** Use the font pairing: ${config.fontPairing}.
- **UI Components:** ${config.componentLibrary !== 'None (Default Tailwind)' ? `Integrate the ${config.componentLibrary} component library with Tailwind CSS.` : 'Use Tailwind CSS for styling without an additional component library.'}

**Pages & Structure:**
${pagesOrSectionsPrompt}

**Marketing & Integration:**
${config.facebookFunnel && config.facebookUrl ? `- **Facebook Funnel Integration:** Implement a Facebook Pixel for tracking, a lead capture form that integrates with Facebook Ads, and a Messenger chat widget. The target Facebook page is: ${config.facebookUrl}` : "- No specific marketing integrations required."}

**Backend Features:**
${config.backendFeatures.auth || config.backendFeatures.database ? 'Include the following backend functionality:\n' +
    (config.backendFeatures.auth ? '  - User Authentication: Set up a complete user sign-up, sign-in, and sign-out flow.\n' : '') +
    (config.backendFeatures.database ? '  - Database Schema: Define and set up a basic database schema to support the application\'s core features (e.g., for a blog, user profiles).\n' : '')
: "- This is a frontend-only project. No backend features are required."}

Provide the complete, ready-to-use code for this project, including React components, Tailwind CSS classes, and any necessary setup files.
`;
    setGeneratedPrompt(prompt);
  }, [config]);

  useEffect(() => {
    generatePrompt();
  }, [config, generatePrompt]);
  
  const handleReset = () => {
    setConfig(initialConfig);
    localStorage.removeItem('websiteConfig');
    setLiveRegionMessage('Form has been reset to default values.');
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(generatedPrompt);
    setIsPromptCopied(true);
    setLiveRegionMessage('Prompt copied to clipboard.');
    setTimeout(() => setIsPromptCopied(false), 2000);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      await analyzePdf(file);
    } else {
      setError('Please upload a valid PDF file.');
      setLiveRegionMessage('Error: Please upload a valid PDF file.');
    }
  };

  const analyzePdf = async (file: File) => {
    setIsAnalyzing(true);
    setError(null);
    setLiveRegionMessage('Analyzing PDF...');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      const fileReader = new FileReader();
      fileReader.onload = async (e) => {
        const base64Data = (e.target?.result as string).split(',')[1];
        const pdfPart = {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Data,
          },
        };
        const textPart = {
          text: `Analyze the attached PDF document, which could be a business plan, company profile, or marketing brochure. Based on its content, generate a list of exactly three distinct and creative recommendations for a new website or web application. For each recommendation, provide:
          1. A creative "websiteName".
          2. A concise "businessType" that describes its core function.
          3. A descriptive "designStyle".
          4. A detailed "outline" for the website's structure and content, formatted as a string with markdown for sections and bullet points.`
        };

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: { parts: [textPart, pdfPart] },
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      websiteName: { type: Type.STRING },
                      businessType: { type: Type.STRING },
                      designStyle: { type: Type.STRING },
                      outline: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        });

        const json = JSON.parse(response.text!);
        setRecommendations(json.recommendations);
        setShowRecsModal(true);
        setLiveRegionMessage('Analysis complete. Three recommendations are available.');
      };
      fileReader.readAsDataURL(file);
    } catch (e) {
      console.error(e);
      setError('Failed to analyze the PDF. Please try again.');
      setLiveRegionMessage('Error: Failed to analyze the PDF. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

    const handleGenerateWireframe = async () => {
    if (!pastedContent.trim()) {
      setError('Please paste content first to generate a wireframe.');
      setLiveRegionMessage('Error: Paste content to generate a wireframe.');
      return;
    }
    setIsGeneratingWireframe(true);
    setError(null);
    setLiveRegionMessage('AI is sketching a layout...');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: `Based on the following website content, generate a simple, clean, low-fidelity, black and white wireframe sketch of a potential webpage layout. Focus on the main structural elements like header, hero section, content blocks, and footer.\n\nCONTENT:\n${pastedContent}` }]
        },
        config: {
          responseModalities: [Modality.IMAGE],
        },
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          setWireframeImage(part.inlineData.data);
          setLiveRegionMessage('Wireframe sketch generated.');
          break;
        }
      }
    } catch (e) {
      console.error('Failed to generate wireframe:', e);
      setError('Sorry, the AI couldn\'t generate a wireframe. Please try again.');
      setLiveRegionMessage('Error: Failed to generate wireframe.');
    } finally {
      setIsGeneratingWireframe(false);
    }
  };

    const handleAnalyzeUrlContent = async () => {
    if (!pastedContent.trim()) {
      setError('Please paste the website content before analyzing.');
      setLiveRegionMessage('Error: Please paste content to analyze.');
      return;
    }
    setIsAnalyzingUrl(true);
    setError(null);
    setLiveRegionMessage('Analyzing website content...');

    const parts: ({ text: string } | { inlineData: { mimeType: string, data: string } })[] = [{
      text: `Analyze the following website content (from URL: ${urlToAnalyze}). If an image is provided, use it as a visual reference for the layout and structure. Based on this information, generate a list of exactly three distinct and creative recommendations for a new website or web application. For each recommendation, provide:
        1. A creative "websiteName".
        2. A concise "businessType" that describes its core function.
        3. A descriptive "designStyle" inspired by the visual reference if available.
        4. A detailed "outline" for the website's structure and content, formatted as a string with markdown.

        Website Content:
        ---
        ${pastedContent}`
    }];

    if (wireframeImage) {
      parts.push({
        inlineData: {
          mimeType: 'image/png',
          data: wireframeImage,
        },
      });
    }

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    websiteName: { type: Type.STRING },
                    businessType: { type: Type.STRING },
                    designStyle: { type: Type.STRING },
                    outline: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const json = JSON.parse(response.text!);
      setRecommendations(json.recommendations);
      setShowRecsModal(true);
      setLiveRegionMessage('Website content analysis complete. Three recommendations are available.');
    } catch (e) {
      console.error(e);
      setError('Failed to analyze the website content. Please try again.');
      setLiveRegionMessage('Error: Failed to analyze website content.');
    } finally {
      setIsAnalyzingUrl(false);
    }
  };


  const handleApproveRecommendation = (rec: Recommendation) => {
    setConfig(prev => ({
      ...prev,
      websiteName: rec.websiteName,
      businessType: rec.businessType,
      designStyle: rec.designStyle,
    }));
    setShowRecsModal(false);
    setLiveRegionMessage(`${rec.websiteName} recommendation has been applied to the form.`);
  };
  
  const getSuggestions = async (type: SuggestionType) => {
        setSuggestionLoading(prev => ({ ...prev, [type]: true }));
        setLiveRegionMessage(`Getting AI suggestions for ${type}...`);
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            let prompt = '';
            let context = '';

            if (type === 'websiteName') {
                context = `Business Type: ${config.businessType}, Design Style: ${config.designStyle}`;
                prompt = `Based on the following context, suggest 5 creative and professional website names.\n\nContext: ${context}`;
            } else if (type === 'businessType') {
                context = `Website Name: ${config.websiteName}`;
                prompt = `Based on the website name "${context}", suggest 5 concise and descriptive business types.`;
            } else if (type === 'designStyle') {
                context = `Website Name: ${config.websiteName}, Business Type: ${config.businessType}`;
                prompt = `For a project with the following details, suggest 5 descriptive design styles (e.g., "Minimalist and clean with a focus on typography", "Bold and energetic with vibrant colors").\n\nContext: ${context}`;
            } else if (type === 'url') {
                prompt = 'Suggest 5 example URLs of well-designed websites for inspiration.';
            }

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            suggestions: { type: Type.ARRAY, items: { type: Type.STRING } }
                        }
                    }
                }
            });
            const json = JSON.parse(response.text!);
            setSuggestions(prev => ({...prev, [type]: json.suggestions}));
             setLiveRegionMessage(`Suggestions for ${type} are now available.`);
        } catch (e) {
            console.error(`Failed to get suggestions for ${type}:`, e);
            setLiveRegionMessage(`Error: Could not get suggestions for ${type}.`);
        } finally {
            setSuggestionLoading(prev => ({ ...prev, [type]: false }));
        }
  };

    const handleRefinePrompt = async () => {
        setIsRefining(true);
        setLiveRegionMessage('Refining prompt with AI...');
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: `As an expert prompt engineer, please refine and enhance the following developer prompt. Add more detail, clarify instructions, and suggest creative angles where appropriate, while keeping the user's core requirements intact. Make the final prompt more robust and professional.\n\nOriginal Prompt:\n---\n${generatedPrompt}`,
            });
            setGeneratedPrompt(response.text!);
            setLiveRegionMessage('Prompt has been refined by AI.');
        } catch (e) {
            console.error("Failed to refine prompt:", e);
             setLiveRegionMessage('Error: Failed to refine prompt.');
        } finally {
            setIsRefining(false);
        }
    };
    
    const handleBuildApp = async () => {
        setIsBuildingCode(true);
        setGeneratedFiles([]);
        setSelectedFile(null);
        setError(null);
        setLiveRegionMessage('AI is building the application code...');
        try {
          const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Based on the following detailed prompt, act as an expert full-stack developer. Generate the complete, production-ready code as a set of files. Return a JSON object containing an array of file objects, where each object has a 'name' (including the path, e.g., 'src/components/Button.tsx') and 'code'.\n\nPrompt:\n---\n${generatedPrompt}`,
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  files: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        code: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
          });

          const json = JSON.parse(response.text!);
          setGeneratedFiles(json.files);
          setSelectedFile(json.files[0]?.name || null);
          setActiveTab('code');
          setLiveRegionMessage('Code generation complete. You can now view the files.');
        } catch (e) {
          console.error("Failed to build app:", e);
          setError("Sorry, the AI failed to build the code. You can try refining the prompt or try again.");
          setLiveRegionMessage("Error: Failed to build application code.");
        } finally {
          setIsBuildingCode(false);
        }
    };
    
    const handleDownloadZip = () => {
        const zip = new JSZip();
        generatedFiles.forEach(file => {
            zip.file(file.name, file.code);
        });
        zip.generateAsync({ type: 'blob' }).then(content => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(content);
            link.download = `${config.websiteName.replace(/\s+/g, '_') || 'ai_generated_app'}.zip`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setLiveRegionMessage(`Downloading ${link.download}`);
        });
    };

    const useModalAccessibility = (modalRef: React.RefObject<HTMLElement>, isOpen: boolean, onClose: () => void) => {
        useEffect(() => {
            if (!isOpen || !modalRef.current) return;

            const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), textarea, input, select'
            );
            if (focusableElements.length === 0) return;
            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            const handleKeyDown = (event: KeyboardEvent) => {
                if (event.key === 'Escape') {
                    onClose();
                }
                if (event.key === 'Tab') {
                    if (event.shiftKey) {
                        if (document.activeElement === firstElement) {
                            lastElement.focus();
                            event.preventDefault();
                        }
                    } else {
                        if (document.activeElement === lastElement) {
                            firstElement.focus();
                            event.preventDefault();
                        }
                    }
                }
            };
            
            const previouslyFocusedElement = document.activeElement as HTMLElement;
            document.addEventListener('keydown', handleKeyDown);
            firstElement?.focus();

            return () => {
              document.removeEventListener('keydown', handleKeyDown);
              previouslyFocusedElement?.focus();
            };
        }, [isOpen, onClose, modalRef]);
    };

    const handleFetchDataClick = () => {
        setIsFetchingData(true);
        setLiveRegionMessage(`Preparing to analyze ${urlToAnalyze}...`);
        setTimeout(() => {
          setAnalysisStep('content');
          setIsFetchingData(false);
          setPastedContent('**TITLE:**\n""\n\n**DESCRIPTION / KEY CONTENT:**\n""');
          setLiveRegionMessage('Please paste the website title and description into the template.');
        }, 1000);
    };

    const handleUrlAnalysisBack = () => {
        setAnalysisStep('url');
        setPastedContent('');
        setUrlToAnalyze('');
        setWireframeImage(null);
    };

    useModalAccessibility(recsModalRef, showRecsModal, () => setShowRecsModal(false));
    useModalAccessibility(reviewModalRef, showReviewModal, () => setShowReviewModal(false));

    const ReviewPoint: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
        <div>
            <h4 className="font-semibold text-purple-300 mt-4">{title}</h4>
            <p className="text-gray-400 text-sm mt-1">{children}</p>
        </div>
    );

  const selectedFileContent = generatedFiles.find(f => f.name === selectedFile)?.code || '';

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4 sm:p-6 lg:p-8 font-sans">
      <div aria-live="polite" className="sr-only">
        {liveRegionMessage}
      </div>
      <div className="w-full max-w-7xl">
        <header className="text-center mb-8">
            <div className="flex items-center justify-center gap-4 mb-2">
                <Icon name="logo" className="h-10 w-10 text-purple-400" />
                <h1 id="main-title" className="text-3xl sm:text-4xl font-bold tracking-tight text-white">AI Website Prompt Generator</h1>
            </div>
            <p className="text-gray-400 max-w-2xl mx-auto">
                An advanced tool that uses the Gemini API to analyze PDF documents and user inputs to generate detailed, customizable prompts for creating websites and landing pages.
            </p>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">Configuration</h2>
                <button
                    onClick={handleReset}
                    className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
                    aria-label="Reset form to default values"
                >
                    <Icon name="refresh" className="h-4 w-4" />
                    Reset
                </button>
            </div>
            
            <div className="border border-gray-700/50 rounded-xl p-4 space-y-4 bg-gray-800/20">
                 <h3 id="ai-tools-heading" className="flex items-center text-md font-semibold">
                    <Icon name="sparkles" className="h-5 w-5 mr-3 text-purple-400" aria-hidden="true" />
                    AI Assistant Tools
                </h3>
                <div>
                    <p className="text-sm text-gray-400 mb-2" id="pdf-analysis-description">Upload a business plan or marketing document to get tailored website recommendations.</p>
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isAnalyzing}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-purple-500 disabled:bg-purple-800 disabled:cursor-wait"
                        aria-describedby="pdf-analysis-description"
                        aria-busy={isAnalyzing}
                    >
                        {isAnalyzing ? <><Icon name="spinner" className="h-5 w-5 animate-spin" /> Analyzing PDF...</> : <><Icon name="analyze" className="h-5 w-5" /> Upload PDF & Get Ideas</>}
                    </button>
                    <input id="pdf-upload" type="file" ref={fileInputRef} onChange={handleFileChange} accept=".pdf" className="hidden" aria-hidden="true" />
                </div>

                <div className="border-t border-gray-700/50"></div>
                
                 <div className="pt-2">
                     <p className="text-sm text-gray-400 mb-2" id="url-analysis-description">Analyze a live website to get inspiration and generate recommendations.</p>
                    {analysisStep === 'url' && (
                        <div className="space-y-4">
                            <TextInput id="urlToAnalyze" label="Website URL" value={urlToAnalyze} onChange={(e) => setUrlToAnalyze(e.target.value)} placeholder="https://example.com" />
                             {urlToAnalyze && (
                            <button
                                onClick={handleFetchDataClick}
                                disabled={isFetchingData}
                                className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-gray-300 bg-gray-700 rounded-lg hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-purple-500 disabled:bg-gray-800 disabled:cursor-wait"
                                aria-busy={isFetchingData}
                            >
                                {isFetchingData ? <><Icon name="spinner" className="h-5 w-5 animate-spin" /> Preparing...</> : 'Fetch Website Data'}
                            </button>
                            )}
                        </div>
                    )}
                    {analysisStep === 'content' && (
                        <div className="space-y-4 p-4 bg-gray-700/30 rounded-lg">
                           <p className="text-sm text-gray-400" id="content-paste-description">
                                Visit <a href={urlToAnalyze} target="_blank" rel="noopener noreferrer" className="text-purple-400 underline">{urlToAnalyze}</a>, then copy and paste the website's title and its main meta description or a key paragraph here.
                            </p>
                            <textarea
                            id="pastedContent"
                            value={pastedContent}
                            onChange={(e) => setPastedContent(e.target.value)}
                            placeholder='Paste website content here...'
                            rows={8}
                            className="w-full bg-gray-800 border border-gray-600 rounded-lg shadow-sm py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm font-mono"
                            aria-label="Pasted website content"
                            aria-describedby="content-paste-description"
                            ></textarea>
                            
                            <div className="mt-2">
                              <button onClick={handleGenerateWireframe} disabled={isGeneratingWireframe || !pastedContent.trim()} className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-gray-300 bg-gray-600 rounded-lg hover:bg-gray-500 disabled:bg-gray-700 disabled:cursor-not-allowed">
                                {isGeneratingWireframe ? <><Icon name="spinner" className="h-5 w-5 animate-spin" /> Generating Sketch...</> : <><Icon name="dashboard" className="h-5 w-5" /> Generate Wireframe Sketch</>}
                              </button>
                            </div>

                            {isGeneratingWireframe && <p className="text-sm text-center text-gray-400 animate-pulse">AI is sketching a layout...</p>}

                            {wireframeImage && (
                              <div className="mt-4 p-2 border border-gray-600 rounded-lg">
                                <div className="flex justify-between items-center mb-2">
                                  <h4 className="text-sm font-medium text-gray-300">Generated Wireframe Sketch</h4>
                                  <button onClick={() => setWireframeImage(null)} className="text-xs text-gray-400 hover:text-white" aria-label="Clear generated wireframe sketch">Clear</button>
                                </div>
                                <img src={`data:image/png;base64,${wireframeImage}`} alt="AI-generated wireframe of a website layout" className="rounded-md border border-gray-500" />
                              </div>
                            )}

                            <div className="flex gap-2 pt-4">
                                <button onClick={handleUrlAnalysisBack} className="px-4 py-2 text-sm font-semibold text-gray-300 bg-gray-600 rounded-md hover:bg-gray-500">Back</button>
                                <button onClick={handleAnalyzeUrlContent} disabled={isAnalyzingUrl || !pastedContent} className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-wait" aria-busy={isAnalyzingUrl}>
                                    {isAnalyzingUrl ? <><Icon name="spinner" className="h-5 w-5 animate-spin" /> Analyzing...</> : 'Analyze Pasted Content'}
                                </button>
                            </div>
                        </div>
                    )}
                     {error && <p className="text-red-400 text-sm mt-2" role="alert">{error}</p>}
                </div>
            </div>
            
            <h3 className="text-lg font-semibold text-white flex items-center gap-3 pt-4"><Icon name="edit" className="h-5 w-5 text-purple-400" /> Core Configuration</h3>
            <div className="space-y-4">
              <SuggestionInput
                  id="websiteName"
                  label="Website Name"
                  value={config.websiteName}
                  onChange={(e) => setConfig(prev => ({...prev, websiteName: e.target.value}))}
                  suggestions={suggestions.websiteName || []}
                  onSuggestionSelect={(val) => setConfig(prev => ({...prev, websiteName: val}))}
                  onGetSuggestions={() => getSuggestions('websiteName')}
                  isLoading={!!suggestionLoading.websiteName}
                  error={validationErrors.websiteName}
              />
              <SuggestionInput
                  id="businessType"
                  label="Business Type / Domain"
                  value={config.businessType}
                  onChange={(e) => setConfig(prev => ({...prev, businessType: e.target.value}))}
                  suggestions={suggestions.businessType || []}
                  onSuggestionSelect={(val) => setConfig(prev => ({...prev, businessType: val}))}
                  onGetSuggestions={() => getSuggestions('businessType')}
                  isLoading={!!suggestionLoading.businessType}
              />
              <SuggestionInput
                  id="designStyle"
                  label="Core Design Style / Aesthetics"
                  value={config.designStyle}
                  onChange={(e) => setConfig(prev => ({...prev, designStyle: e.target.value}))}
                  suggestions={suggestions.designStyle || []}
                  onSuggestionSelect={(val) => setConfig(prev => ({...prev, designStyle: val}))}
                  onGetSuggestions={() => getSuggestions('designStyle')}
                  isLoading={!!suggestionLoading.designStyle}
              />
               <div role="radiogroup" aria-labelledby="project-type-heading" className="flex space-x-4 pt-2">
                <span id="project-type-heading" className="block text-sm font-medium text-gray-300 mb-1">Project Type:</span>
                <button onClick={() => handleProjectTypeChange(ProjectType.WebApplication)} className={`px-4 py-2 text-sm rounded-md ${config.projectType === ProjectType.WebApplication ? 'bg-purple-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`} role="radio" aria-checked={config.projectType === ProjectType.WebApplication}>Web Application</button>
                <button onClick={() => handleProjectTypeChange(ProjectType.LandingPage)} className={`px-4 py-2 text-sm rounded-md ${config.projectType === ProjectType.LandingPage ? 'bg-purple-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`} role="radio" aria-checked={config.projectType === ProjectType.LandingPage}>Landing Page</button>
              </div>
            </div>

             <div className="border-t border-gray-700/50"></div>

            <h3 className="text-lg font-semibold text-white flex items-center gap-3"><Icon name="layers" className="h-5 w-5 text-purple-400" /> Pages & Structure</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(Object.keys(config.pages) as Array<keyof typeof config.pages>).map(page => (
                  <div key={page} className="flex flex-col gap-2">
                    <Checkbox
                      id={`page-${String(page)}`}
                      label={String(page).charAt(0).toUpperCase() + String(page).slice(1)}
                      checked={config.pages[page as keyof typeof config.pages].enabled}
                      onChange={() => handleCheckboxChange(page as keyof WebsiteConfig['pages'])}
                      disabled={config.projectType === ProjectType.LandingPage && page !== 'home'}
                    />
                    {config.pages[page as keyof typeof config.pages].enabled && (
                       <TextInput
                          id={`${String(page)}-brief`}
                          label="Brief"
                          value={config.pages[page as keyof typeof config.pages].brief}
                          onChange={(e) => handlePageBriefChange(page as keyof WebsiteConfig['pages'], e.target.value)}
                          placeholder={`One-sentence brief for ${String(page)}...`}
                        />
                    )}
                  </div>
                ))}
              </div>
            
            <div className="border-t border-gray-700/50"></div>

            <h3 className="text-lg font-semibold text-white flex items-center gap-3"><Icon name="palette" className="h-5 w-5 text-purple-400" /> Design Customization</h3>
             <div className="space-y-4">
                <ColorInput id="primaryColor" label="Primary Color" value={config.primaryColor} onChange={(e) => setConfig(prev => ({ ...prev, primaryColor: e.target.value }))} />
                <SelectInput id="fontPairing" label="Font Pairing" value={config.fontPairing} onChange={(e) => setConfig(prev => ({ ...prev, fontPairing: e.target.value }))} options={fontPairings} />
                <SelectInput id="componentLibrary" label="Component Library" value={config.componentLibrary} onChange={(e) => setConfig(prev => ({ ...prev, componentLibrary: e.target.value }))} options={componentLibraries} />
            </div>

            <div className="border-t border-gray-700/50"></div>
            
            <div className={`${config.projectType === ProjectType.LandingPage ? 'opacity-50 pointer-events-none' : ''}`}>
                <h3 className="text-lg font-semibold text-white flex items-center gap-3"><Icon name="share" className="h-5 w-5 text-purple-400" /> Integrations & Backend</h3>
                 <div className="space-y-4 mt-4">
                     <Checkbox id="facebookFunnel" label="Funnel with Facebook Page" checked={config.facebookFunnel} onChange={() => handleCheckboxChange('facebookFunnel')} />
                  {config.facebookFunnel && (
                      <TextInput
                        id="facebookUrl"
                        label="Facebook Page URL"
                        value={config.facebookUrl}
                        onChange={(e) => setConfig(prev => ({...prev, facebookUrl: e.target.value}))}
                        placeholder="https://facebook.com/yourpage"
                        error={validationErrors.facebookUrl}
                      />
                  )}
                    <Checkbox id="auth" label="Include user authentication" checked={config.backendFeatures.auth} onChange={() => handleCheckboxChange('auth')} />
                    <Checkbox id="database" label="Set up a database schema" checked={config.backendFeatures.database} onChange={() => handleCheckboxChange('database')} />
                </div>
            </div>

          </div>

          <div className="flex flex-col gap-4 sticky top-8 self-start">
             <div className="flex border-b border-gray-700">
                <button onClick={() => setActiveTab('prompt')} className={`px-4 py-2 text-sm font-medium ${activeTab === 'prompt' ? 'border-b-2 border-purple-400 text-white' : 'text-gray-400 hover:text-white'}`} role="tab" aria-selected={activeTab === 'prompt'} aria-controls="prompt-panel">Generated Prompt</button>
                <button onClick={() => setActiveTab('code')} disabled={generatedFiles.length === 0} className={`px-4 py-2 text-sm font-medium ${activeTab === 'code' ? 'border-b-2 border-purple-400 text-white' : 'text-gray-400 hover:text-white'} disabled:text-gray-600 disabled:cursor-not-allowed`} role="tab" aria-selected={activeTab === 'code'} aria-controls="code-panel">Generated Code</button>
             </div>

             {activeTab === 'prompt' && (
                <div id="prompt-panel" role="tabpanel">
                  <div className="relative">
                    <textarea
                      id="generatedPrompt"
                      aria-labelledby="prompt-heading"
                      readOnly
                      value={generatedPrompt}
                      className="w-full h-96 min-h-[40rem] p-4 bg-gray-800 border border-gray-700 rounded-xl font-mono text-sm text-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                   <div className="flex justify-between items-center mt-4">
                       <div className="flex gap-2">
                          <button
                              onClick={handleCopyPrompt}
                              disabled={isFormInvalid}
                              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed"
                              aria-label="Copy generated prompt"
                          >
                              <Icon name={isPromptCopied ? "check" : "copy"} className="h-5 w-5" />
                              {isPromptCopied ? 'Copied!' : 'Copy Prompt'}
                          </button>
                          <button
                              onClick={handleRefinePrompt}
                              disabled={isRefining || isFormInvalid}
                              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed"
                              aria-label="Refine generated prompt with AI"
                              aria-busy={isRefining}
                          >
                              {isRefining ? (
                                  <Icon name="spinner" className="h-5 w-5 animate-spin" />
                              ) : (
                                  <Icon name="sparkles" className="h-5 w-5" />
                              )}
                              Refine with AI
                          </button>
                           <button
                                onClick={handleBuildApp}
                                disabled={isBuildingCode || isFormInvalid}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-green-600 rounded-md hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed"
                                aria-label="Build application code with AI"
                                aria-busy={isBuildingCode}
                            >
                                {isBuildingCode ? (
                                    <Icon name="spinner" className="h-5 w-5 animate-spin" />
                                ) : (
                                    <Icon name="code" className="h-5 w-5" />
                                )}
                                Build My App
                            </button>
                      </div>
                  </div>
                </div>
             )}

            {activeTab === 'code' && (
                <div id="code-panel" role="tabpanel">
                  <div className="flex h-[44rem] border border-gray-700 rounded-xl overflow-hidden">
                      <div className="w-1/3 bg-gray-800/50 p-2 overflow-y-auto">
                        <h3 className="text-sm font-semibold p-2">Files</h3>
                        <ul>
                          {generatedFiles.map(file => (
                            <li key={file.name}>
                              <button onClick={() => setSelectedFile(file.name)} className={`w-full text-left text-sm p-2 rounded-md ${selectedFile === file.name ? 'bg-purple-600/30' : 'hover:bg-gray-700/50'}`}>
                                {file.name}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="w-2/3 bg-gray-800">
                        <pre className="h-full overflow-auto p-4 font-mono text-xs text-gray-300">
                          <code>{selectedFileContent}</code>
                        </pre>
                      </div>
                  </div>
                   <div className="flex justify-end items-center mt-4">
                        <button
                            onClick={handleDownloadZip}
                            disabled={generatedFiles.length === 0}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed"
                            aria-label="Download generated code as a zip file"
                        >
                            <Icon name="download" className="h-5 w-5" />
                            Download .zip
                        </button>
                    </div>
                </div>
            )}


          </div>
        </main>
      </div>

       {showRecsModal && (
        <div role="dialog" aria-modal="true" aria-labelledby="recs-modal-title" className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div ref={recsModalRef} className="bg-gray-800 rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
            <header className="p-4 border-b border-gray-700 flex justify-between items-center">
              <h2 id="recs-modal-title" className="text-lg font-semibold flex items-center gap-2">
                <Icon name="sparkles" className="h-6 w-6 text-purple-400" />
                AI Recommendations
              </h2>
              <button onClick={() => setShowRecsModal(false)} aria-label="Close recommendations modal" className="p-1 rounded-full hover:bg-gray-700">
                <Icon name="close" className="h-6 w-6" />
              </button>
            </header>
            <div className="p-6 overflow-y-auto">
              <p id="recs-modal-description" className="text-sm text-gray-400 mb-6">Based on your document, here are three tailored website ideas. Choose one to populate the form.</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {recommendations.map((rec, index) => (
                  <div key={index} className="bg-gray-700/50 p-4 rounded-lg flex flex-col">
                    <h3 className="font-semibold text-purple-300">{rec.websiteName}</h3>
                    <p className="text-sm text-gray-300 mt-1">{rec.businessType}</p>
                    <p className="text-xs text-gray-400 mt-1 italic">"{rec.designStyle}"</p>
                    <div className="text-sm mt-4 pt-4 border-t border-gray-600/50 flex-grow">
                        <pre className="whitespace-pre-wrap font-sans text-gray-400">{rec.outline}</pre>
                    </div>
                    <button onClick={() => handleApproveRecommendation(rec)} className="mt-4 px-3 py-2 text-xs font-semibold text-white bg-purple-600 rounded-md hover:bg-purple-700 w-full" aria-label={`Approve and use ${rec.websiteName} recommendation`}>
                      Approve & Use This Idea
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <footer className="p-4 border-t border-gray-700 flex justify-end gap-3">
              <button onClick={() => setShowRecsModal(false)} className="px-4 py-2 text-sm font-semibold text-gray-300 bg-gray-600 rounded-md hover:bg-gray-500">Close</button>
            </footer>
          </div>
        </div>
      )}

      {showReviewModal && (
          <div role="dialog" aria-modal="true" aria-labelledby="review-modal-title" className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
              <div ref={reviewModalRef} className="bg-gray-800 rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
                  <header className="p-4 border-b border-gray-700 flex justify-between items-center">
                      <h2 id="review-modal-title" className="text-lg font-semibold flex items-center gap-2">
                          <Icon name="review" className="h-6 w-6 text-purple-400" />
                          Developer Review & Roadmap
                      </h2>
                      <button onClick={() => setShowReviewModal(false)} aria-label="Close review modal" className="p-1 rounded-full hover:bg-gray-700">
                          <Icon name="close" className="h-6 w-6" />
                      </button>
                  </header>
                  <div className="p-6 overflow-y-auto text-gray-300">
                      <p id="review-modal-description" className="text-sm text-gray-400 mb-6">This is an expert review of the current application, with actionable suggestions for immediate improvements and a strategic roadmap for future enhancements.</p>
                      
                      <section aria-labelledby="immediate-improvements-heading">
                        <h3 id="immediate-improvements-heading" className="text-lg font-semibold text-white mb-2">Immediate Improvements (Next Steps)</h3>
                        <div className="space-y-4">
                            <ReviewPoint title="State Persistence on Refresh">Currently, all form changes are lost on page refresh. Implementing localStorage to save and load the configuration would be a significant quality-of-life improvement for users.</ReviewPoint>
                            <ReviewPoint title="Input Validation">Required fields like "Website Name" and format-specific fields like "Facebook URL" lack validation. Adding simple checks to disable action buttons and show inline errors would prevent bad data and improve UX.</ReviewPoint>
                            <ReviewPoint title="Modal Accessibility & UX">Modals should trap keyboard focus and be dismissible with the 'Escape' key. This is a crucial accessibility improvement for keyboard and screen reader users.</ReviewPoint>
                            <ReviewPoint title="Form Reset Functionality">There is no easy way to clear the form. A "Reset to Defaults" button would allow users to start over without a full page reload.</ReviewPoint>
                        </div>
                      </section>

                      <section aria-labelledby="future-enhancements-heading" className="mt-8">
                          <h3 id="future-enhancements-heading" className="text-lg font-semibold text-white mb-2">Future Enhancements (Roadmap)</h3>
                          <div className="space-y-4">
                            <ReviewPoint title="Granular Content Control">Allow users to write a one-sentence brief for each enabled page. This would make the AI-generated content incredibly specific and useful.</ReviewPoint>
                            <ReviewPoint title="Advanced Design & Tech Options">Instead of a text field for "Design Style," allow users to pick a color palette or select from curated font pairings. An option to specify a component library like Shadcn/UI could also be added.</ReviewPoint>
                            <ReviewPoint title="Backend & Deployment Specifications">Add a new section for "Backend Features" where users could select options like "Include user authentication" or "Set up a database schema," further enriching the generated code's scope.</ReviewPoint>
                          </div>
                      </section>
                  </div>
                   <footer className="p-4 border-t border-gray-700 flex justify-end">
                      <button onClick={() => setShowReviewModal(false)} className="px-4 py-2 text-sm font-semibold text-gray-300 bg-gray-600 rounded-md hover:bg-gray-500">Close</button>
                  </footer>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;