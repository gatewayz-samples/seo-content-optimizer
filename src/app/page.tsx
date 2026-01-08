"use client";

import { useState, useMemo, useCallback, useTransition, memo } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Loader2, AlertCircle, CheckCircle2, ChevronRight, Search } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

interface SEOAnalysis {
  keywords: string[];
  suggestedTitle: string;
  metaDescription: string;
  headingStructure: {
    missing: string[];
    suggestions: string[];
  };
  contentIssues: string[];
  seoScore: number;
}

interface OptimizedContent {
  optimizedText: string;
  changes: string[];
}

interface Model {
  id: string;
  name?: string;
  description?: string;
  context_length?: number;
  pricing?: {
    prompt?: number;
    completion?: number;
  };
  provider?: string;
}

// Memoized model card component
const ModelCard = memo(({ model, isSelected, onSelect }: { model: Model; isSelected: boolean; onSelect: () => void }) => {
  try {
    const displayName = model.name || model.id || "Unknown Model";
    const displayProvider = model.provider || "";
    const displayDescription = model.description ? String(model.description).slice(0, 150) : "";

    return (
      <button
        type="button"
        className={`text-left p-4 rounded-lg border transition-all ${
          isSelected
            ? "border-slate-900 dark:border-slate-100 bg-slate-50 dark:bg-slate-900"
            : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
        }`}
        onClick={onSelect}
      >
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm text-slate-900 dark:text-white truncate">
              {displayName}
            </div>
            {displayProvider && (
              <div className="text-xs text-slate-500 mt-0.5 truncate">
                {displayProvider}
              </div>
            )}
          </div>
          {isSelected && (
            <CheckCircle2 className="h-4 w-4 text-slate-900 dark:text-white flex-shrink-0 mt-0.5" />
          )}
        </div>
        {displayDescription && (
          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-2">
            {displayDescription}
          </p>
        )}
        <div className="flex items-center gap-3 text-xs text-slate-500">
          {model.context_length && typeof model.context_length === 'number' && (
            <span>{Math.round(model.context_length / 1000)}K</span>
          )}
          {model.pricing?.prompt && typeof model.pricing.prompt === 'number' && !isNaN(model.pricing.prompt) && (
            <span>${model.pricing.prompt.toFixed(6)}</span>
          )}
        </div>
      </button>
    );
  } catch (error) {
    console.error("ModelCard render error:", error);
    return (
      <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-500">Error rendering model</div>
      </div>
    );
}
});

ModelCard.displayName = "ModelCard";

export default function Home() {
  const [content, setContent] = useState("");
  const [analysis, setAnalysis] = useState<SEOAnalysis | null>(null);
  const [optimizedContent, setOptimizedContent] = useState<OptimizedContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("input");

  // Model picker state
  const [selectedModel, setSelectedModel] = useState("meta-llama/llama-3.3-70b-instruct");
  const [models, setModels] = useState<Model[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelDialogOpen, setModelDialogOpen] = useState(false);
  const [modelSearchQuery, setModelSearchQuery] = useState("");
  const [displayLimit, setDisplayLimit] = useState(20);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const fetchModels = useCallback(async () => {
    if (models.length > 0) {
      console.log("Models already loaded, skipping fetch");
      return;
    }

    console.log("Starting to fetch models...");
    setLoadingModels(true);
    setModelError(null);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.log("Fetch timeout, aborting...");
        controller.abort();
      }, 30000); // Increased timeout for loading more models

      console.log("Fetching from API...");
      // Fetch up to 1000 models from the API
      const response = await fetch("/api/models?limit=1000&gateway=openrouter", {
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      console.log("Fetch response received:", response.ok, response.status);

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      console.log("Raw data received:", typeof data, Array.isArray(data));

      // Parse models with extensive error handling
      let modelsList: any[] = [];

      try {
        if (typeof data === 'string') {
          const parsed = JSON.parse(data);
          modelsList = Array.isArray(parsed.data) ? parsed.data : Array.isArray(parsed) ? parsed : [];
        } else if (Array.isArray(data?.data)) {
          modelsList = data.data;
        } else if (Array.isArray(data)) {
          modelsList = data;
        }
      } catch (parseError) {
        console.error("Error parsing models data:", parseError);
        throw new Error("Failed to parse models data");
      }

      console.log("Models list length:", modelsList.length);

      // Strict validation and sanitization
      const validModels: Model[] = [];

      for (let i = 0; i < modelsList.length; i++) {
        try {
          const m = modelsList[i];

          if (!m || !m.id || typeof m.id !== 'string') {
            console.log(`Skipping invalid model at index ${i}`);
            continue;
          }

          // Validate pricing data carefully
          let pricingData: { prompt?: number; completion?: number } | undefined = undefined;
          if (m.pricing && typeof m.pricing === 'object') {
            const promptPrice = typeof m.pricing.prompt === 'number' && !isNaN(m.pricing.prompt) ? m.pricing.prompt : undefined;
            const completionPrice = typeof m.pricing.completion === 'number' && !isNaN(m.pricing.completion) ? m.pricing.completion : undefined;

            if (promptPrice !== undefined || completionPrice !== undefined) {
              pricingData = {
                prompt: promptPrice,
                completion: completionPrice
              };
            }
          }

          // Create clean model object with only safe data
          const cleanModel: Model = {
            id: String(m.id).slice(0, 200),
            name: m.name ? String(m.name).slice(0, 200) : String(m.id).slice(0, 200),
            provider: m.provider ? String(m.provider).slice(0, 100) : undefined,
            context_length: typeof m.context_length === 'number' && !isNaN(m.context_length) ? m.context_length : undefined,
            pricing: pricingData,
            description: m.description ? String(m.description).slice(0, 150) : undefined
          };

          validModels.push(cleanModel);
        } catch (modelError) {
          console.error(`Error processing model at index ${i}:`, modelError);
        }
      }

      console.log("Valid models count:", validModels.length);

      if (validModels.length === 0) {
        setModelError("No valid models found");
        return;
      }

      // Set models in transition to prevent blocking
      console.log("Setting models state...");
      startTransition(() => {
        setModels(validModels);
        console.log("Models state updated successfully with", validModels.length, "models");
      });

    } catch (err) {
      console.error("Error fetching models:", err);
      setModelError(err instanceof Error ? err.message : "Failed to load models");
    } finally {
      console.log("Fetch models complete, setting loading to false");
      setLoadingModels(false);
    }
  }, [models.length]);

  const handleModelDialogOpen = useCallback((open: boolean) => {
    console.log("Dialog open changed:", open);
    setModelDialogOpen(open);
    if (open) {
      // Automatically fetch models when modal opens
      fetchModels();
    } else {
      setModelSearchQuery("");
      setDisplayLimit(20);
      setModelError(null);
    }
  }, [fetchModels]);

  // Simplified filtered models with error handling
  const filteredModels = useMemo(() => {
    try {
      console.log("Computing filtered models, total models:", models.length);

      if (!Array.isArray(models) || models.length === 0) {
        return [];
      }

      let filtered = models;

      if(modelSearchQuery && modelSearchQuery.trim()) {
        const searchLower = modelSearchQuery.toLowerCase();
        filtered = models.filter((model) => {
          try {
            const id = model?.id?.toLowerCase() || "";
            const name = model?.name?.toLowerCase() || "";
            const provider = model?.provider?.toLowerCase() || "";
            return id.includes(searchLower) || name.includes(searchLower) || provider.includes(searchLower);
          } catch {
            return false;
          }
        });
      }

      const result = filtered.slice(0, displayLimit);
      console.log("Filtered models count:", result.length);
      return result;
    } catch (error) {
      console.error("Error in filteredModels:", error);
      return [];
    }
  }, [models, modelSearchQuery, displayLimit]);

  const hasMoreModels = useMemo(() => {
    try {
      if (!Array.isArray(models) || models.length === 0) return false;

      if (!modelSearchQuery || !modelSearchQuery.trim()) {
        return displayLimit < models.length;
      }

      const searchLower = modelSearchQuery.toLowerCase();
      const totalFiltered = models.filter((model) => {
        try {
          const id = model?.id?.toLowerCase() || "";
          const name = model?.name?.toLowerCase() || "";
          const provider = model?.provider?.toLowerCase() || "";
          return id.includes(searchLower) || name.includes(searchLower) || provider.includes(searchLower);
        } catch {
          return false;
        }
      }).length;

      return displayLimit < totalFiltered;
    } catch (error) {
      console.error("Error in hasMoreModels:", error);
      return false;
    }
  }, [models, modelSearchQuery, displayLimit]);

  const totalFilteredCount = useMemo(() => {
    if (!Array.isArray(models) || models.length === 0) return 0;

    if (!modelSearchQuery || !modelSearchQuery.trim()) {
      return models.length;
    }

    const searchLower = modelSearchQuery.toLowerCase();
    return models.filter((model) => {
      try {
        const id = model?.id?.toLowerCase() || "";
        const name = model?.name?.toLowerCase() || "";
        const provider = model?.provider?.toLowerCase() || "";
        return id.includes(searchLower) || name.includes(searchLower) || provider.includes(searchLower);
      } catch {
        return false;
      }
    }).length;
  }, [models, modelSearchQuery]);

  const analyzeContent = async () => {
    if (!content.trim()) {
      setError("Please enter some content to analyze");
      return;
    }

    setLoading(true);
    setError(null);
setAnalysis(null);
    setOptimizedContent(null);

    try {
      const response = await fetch("/api/analyze-seo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content, model: selectedModel }),
      });

      if (!response.ok) {
        throw new Error("Failed to analyze content");
      }

      const data = await response.json();
      setAnalysis(data.analysis);
      setActiveTab("analysis");
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const optimizeContent = async () => {
    if (!analysis) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/optimize-content", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content, analysis, model: selectedModel }),
      });

      if (!response.ok) {
        throw new Error("Failed to optimize content");
      }

      const data = await response.json();
      setOptimizedContent(data.optimizedContent);
      setActiveTab("optimized");
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const getSEOScoreColor = (score: number) => {
    if (score >= 80) return "text-slate-900 dark:text-slate-100";
    if (score >= 60) return "text-slate-700 dark:text-slate-300";
    return "text-slate-600 dark:text-slate-400";
  };

  // Function to strip HTML tags for clipboard
  const stripHtmlTags = (html: string) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || "";
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      {/* Hero Section */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-6 py-16 sm:py-20">
          <div className="max-w-3xl">
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white mb-4">
              SEO Content Optimizer
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
              Analyze and optimize your content for better search engine rankings.
              AI-powered insights for technical content teams.
            </p>

            {/* Model Selector */}
            <div className="mt-8">
              <Dialog open={modelDialogOpen} onOpenChange={handleModelDialogOpen}>
                <DialogTrigger asChild>
                  <button className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                    <span>Model: {selectedModel.split('/').pop()}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[80vh] bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-semibold text-slate-900 dark:text-white">
                      Select Model
                    </DialogTitle>
                    <DialogDescription className="text-slate-600 dark:text-slate-400">
                      {loadingModels
                        ? 'Loading models...'
                        : models.length > 0
                          ? `${models.length} models available`
                          : 'No models loaded'}
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4">
                    {/* Search Input */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        placeholder="Search models..."
                        value={modelSearchQuery}
                        onChange={(e) => {
                          const value = e.target.value;
                          startTransition(() => {
                            setModelSearchQuery(value);
                            setDisplayLimit(20);
                          });
                        }}
                        className="pl-10 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                        disabled={loadingModels}
                      />
                      {modelSearchQuery && (
                        <div className="text-xs text-slate-500 mt-1">
                          Found {totalFilteredCount} models
                        </div>
                      )}
                    </div>

                    {/* Models Grid */}
                    <ScrollArea className="h-[400px]">
                      {loadingModels ? (
                        <div className="flex flex-col items-center justify-center h-40 gap-3">
                          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                          <p className="text-sm text-slate-500">Loading all models...</p>
                          <p className="text-xs text-slate-400">This may take a moment</p>
                        </div>
                      ) : modelError ? (
                        <div className="flex flex-col items-center justify-center h-40 gap-3 text-center px-4">
                          <AlertCircle className="h-6 w-6 text-slate-400" />
                          <p className="text-sm text-slate-500">{modelError}</p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              console.log("Retry clicked, resetting models");
                              setModels([]);
                              setModelError(null);
                              fetchModels();
                            }}
                            className="border-slate-200 dark:border-slate-800"
                          >
                            Retry
                          </Button>
                        </div>
                      ) : filteredModels.length === 0 ? (
                        <div className="text-center py-12 text-slate-500">
                          {models.length === 0 ? "No models available" : "No models match your search"}
                        </div>
                      ) : (
                        <div className="space-y-4 pr-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {filteredModels.map((model) => {
                              try {
                                return (
                                  <ModelCard
                                    key={model.id}
                                    model={model}
                                    isSelected={selectedModel === model.id}
                                    onSelect={() => {
                                      console.log("Model selected:", model.id);
                                      setSelectedModel(model.id);
                                      setModelDialogOpen(false);
                                    }}
                                  />
                                );
                              } catch (error) {
                                console.error("Error rendering model:", model.id, error);
                                return null;
                              }
                            })}
                          </div>

                          {/* Load More Button */}
                          {hasMoreModels && (
                            <div className="flex justify-center pt-4">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  console.log("Load more clicked");
                                  startTransition(() => {
                                    setDisplayLimit(prev => Math.min(prev + 20, totalFilteredCount));
                                  });
                                }}
                                className="border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                                disabled={isPending}
                              >
                                {isPending ? "Loading..." : `Load More (${Math.min(20, totalFilteredCount - displayLimit)} more available)`}
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </ScrollArea>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Rest remains the same */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1">
            <TabsTrigger value="input" className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">
              Input
            </TabsTrigger>
            <TabsTrigger value="analysis" disabled={!analysis} className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">
              Analysis
            </TabsTrigger>
            <TabsTrigger value="optimized" disabled={!optimizedContent} className="data-[state=active]:bg-white dark:data-[state=active]:bg-slate-950">
              Optimized
            </TabsTrigger>
          </TabsList>

          <TabsContent value="input" className="mt-6">
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-900 dark:text-white mb-3">
                  Content
</label>
                <Textarea
                  placeholder="Paste your blog content here..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-[400px] text-base bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 focus:border-slate-400 dark:focus:border-slate-600"
                />
              </div>
              {error && (
                <div className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <Button
                  onClick={analyzeContent}
                  disabled={loading || !content.trim()}
                  className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Analyze Content
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="analysis" className="mt-6">
            {analysis && (
              <div className="space-y-6">
                {/* SEO Score */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                  <div className="flex items-baseline justify-between mb-6">
                    <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">SEO Score</h2>
                    <div className={`text-6xl font-semibold tracking-tight ${getSEOScoreColor(analysis.seoScore)}`}>
                      {analysis.seoScore}
                      <span className="text-3xl text-slate-400">/100</span>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <h3 className="text-sm font-medium text-slate-900 dark:text-white mb-2">Suggested Title</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {analysis.suggestedTitle}
                      </p>
                    </div>
                    <Separator className="bg-slate-200 dark:bg-slate-800" />
                    <div>
                      <h3 className="text-sm font-medium text-slate-900 dark:text-white mb-2">Meta Description</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {analysis.metaDescription}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Keywords */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-white mb-4">Target Keywords</h3>
                  <div className="flex flex-wrap gap-2">
                    {analysis.keywords.map((keyword, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-3 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Heading Structure */}
                {(analysis.headingStructure.missing.length > 0 || analysis.headingStructure.suggestions.length > 0) && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-white mb-4">Heading Structure</h3>
                    <div className="space-y-4">
                      {analysis.headingStructure.missing.length > 0 && (
                        <div>
                          <h4 className="text-xs font-medium text-slate-500 dark:text-slate-500 mb-2 uppercase tracking-wide">
                            Missing
                          </h4>
                          <ul className="space-y-2">
                            {analysis.headingStructure.missing.map((item, index) => (
                              <li key={index} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                                <span className="text-slate-400 mt-1">—</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {analysis.headingStructure.suggestions.length > 0 && (
                        <div>
                          <h4 className="text-xs font-medium text-slate-500 dark:text-slate-500 mb-2 uppercase tracking-wide">
                            Suggestions
                          </h4>
                          <ul className="space-y-2">
                            {analysis.headingStructure.suggestions.map((item, index) => (
                              <li key={index} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                                <span className="text-slate-400 mt-1">—</span>
                                <span>{item}</span>
</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Content Issues */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-white mb-4">Content Issues</h3>
                  <ul className="space-y-3">
                    {analysis.contentIssues.map((issue, index) => (
                      <li key={index} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 text-slate-400 mt-0.5 flex-shrink-0" />
                        <span>{issue}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <Button
                    onClick={optimizeContent}
                    disabled={loading}
                    className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Optimizing...
                      </>
                    ) : (
                      <>
                        Generate Optimized Version
                        <ChevronRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="optimized" className="mt-6">
            {optimizedContent && (
              <div className="space-y-6">
                {/* Optimized Content */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                  <h2 className="text-sm font-medium text-slate-900 dark:text-white mb-4">Optimized Content</h2>
                  <ScrollArea className="h-[500px] rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-6">
                    <div
                      className="prose prose-slate dark:prose-invert max-w-none prose-headings:text-slate-900 dark:prose-headings:text-white prose-h1:text-2xl prose-h1:font-bold prose-h1:mb-4 prose-h2:text-xl prose-h2:font-semibold prose-h2:mt-6 prose-h2:mb-3 prose-h3:text-lg prose-h3:font-medium prose-h3:mt-4 prose-h3:mb-2 prose-p:text-slate-700 dark:prose-p:text-slate-300 prose-p:leading-relaxed prose-p:mb-4 prose-ul:my-4 prose-ul:pl-6 prose-li:text-slate-700 dark:prose-li:text-slate-300 prose-li:mb-2 prose-a:text-blue-600 dark:prose-a:text-blue-400 prose-a:underline prose-strong:text-slate-900 dark:prose-strong:text-white"
                      dangerouslySetInnerHTML={{ __html: optimizedContent.optimizedText }}
                    />
                  </ScrollArea>
                </div>

                {/* Changes Made */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-white mb-4">Changes Made</h3>
                  <ul className="space-y-3">
                    {optimizedContent.changes.map((change, index) => (
                      <li key={index} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-slate-400 mt-0.5 flex-shrink-0" />
                        <span>{change}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={() => {
                      navigator.clipboard.writeText(optimizedContent.optimizedText);
                    }}
                    variant="outline"
                    className="border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    Copy HTML
                  </Button>
                  <Button
                    onClick={() => {
                      const plainText = stripHtmlTags(optimizedContent.optimizedText);
                      navigator.clipboard.writeText(plainText);
                    }}
                    variant="outline"
                    className="border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    Copy Plain Text
                  </Button>
                  <Button
                    onClick={() => {
                      setContent(optimizedContent.optimizedText);
                      setActiveTab("input");
                      setAnalysis(null);
                      setOptimizedContent(null);
                    }}
                    variant="outline"
                    className="border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    Analyze Again
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
