"use client";

import React, { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Plus, Trash2, Edit, Save } from "lucide-react";
import { Upload as UploadIcon } from "lucide-react";
import { FileUploader } from "@/app/components/admin/FileUploader";
import { useRouter } from "next/navigation";
import AvatarPreview from "@/app/components/CreateCharacter/AvatarPreview";

interface Live2DAvatar {
  avatar_id: string;
  name: string;
  description: string;
  model_path: string;
  background_url: string | null;
  background_type: 'static' | 'video';
  welcome_text: string | null;
  voice_provider: 'openai' | 'elevenlabs' | 'gemini';
  voice_name: string | null;
  voice_description: string | null;
  atmosphere_config: any;
  is_active: boolean;
}

export default function Live2DAdminPage() {
  const supabase = createClient();
  const router = useRouter();
  const [avatars, setAvatars] = useState<Live2DAvatar[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    model_path: 'https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/shizuku/shizuku.model.json',
    background_url: '',
    background_type: 'static' as 'static' | 'video',
    welcome_text: '',
    voice_provider: 'openai' as 'openai' | 'elevenlabs' | 'gemini',
    voice_name: '',
    voice_description: '',
    atmosphere_config: {
      background_sound: '',
      lighting: 'normal',
      mood: 'neutral'
    }
  });

  // Model input method
  const [modelInputMethod, setModelInputMethod] = useState<'path' | 'url' | 'file'>('path');

  useEffect(() => {
    checkAuth();
    fetchAvatars();
  }, []);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      router.push('/login');
      return;
    }
    
    setIsAuthenticated(true);
  };

  const fetchAvatars = async () => {
    try {
      const { data, error } = await supabase
        .from('live2d_avatars')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }
      
      console.log('Fetched avatars:', data);
      setAvatars(data || []);
    } catch (error: any) {
      console.error('Error fetching avatars:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      toast({
        title: "Error",
        description: error?.message || "Failed to fetch avatars",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const { data, error } = await supabase
        .from('live2d_avatars')
        .insert({
          ...formData,
          atmosphere_config: JSON.stringify(formData.atmosphere_config)
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Success",
        description: "Avatar created successfully!",
      });

      fetchAvatars();
      resetForm();
    } catch (error: any) {
      console.error('Error creating avatar:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create avatar",
        variant: "destructive"
      });
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      model_path: 'https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/shizuku/shizuku.model.json',
      background_url: '',
      background_type: 'static',
      welcome_text: '',
      voice_provider: 'openai',
      voice_name: '',
      voice_description: '',
      atmosphere_config: {
        background_sound: '',
        lighting: 'normal',
        mood: 'neutral'
      }
    });
    setModelInputMethod('path');
  };

  const handleLocalFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const modelData = JSON.parse(content);
        
        // Extract base path from the file
        const basePath = `/live2d-models/${modelData.name || 'custom'}/model.json`;
        setFormData({ ...formData, model_path: basePath });
        
        toast({
          title: "Model Loaded",
          description: `Loaded model: ${modelData.name || 'Unknown'}`,
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to parse JSON file",
          variant: "destructive"
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Live2D Avatar Manager</h1>
        <p className="text-gray-600 mt-2">
          Create and manage Live2D avatars for AI characters
        </p>
      </div>

      <Tabs defaultValue="list" className="space-y-6">
        <TabsList>
          <TabsTrigger value="list">All Avatars</TabsTrigger>
          <TabsTrigger value="create">Create New</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          {isLoading ? (
            <p>Loading...</p>
          ) : avatars.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-gray-500">No avatars yet. Create one to get started.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {avatars.map((avatar) => (
                <Card key={avatar.avatar_id} className="overflow-hidden">
                  {/* Avatar Preview */}
                  <div className="w-full bg-gray-100" style={{ height: '200px' }}>
                    <AvatarPreview
                      modelPath={avatar.model_path}
                      backgroundUrl={avatar.background_url}
                      backgroundType={avatar.background_type}
                      width={400}
                      height={200}
                    />
                  </div>
                  
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <CardTitle>{avatar.name}</CardTitle>
                        <CardDescription className="line-clamp-2">{avatar.description}</CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingId(avatar.avatar_id);
                            setFormData({
                              name: avatar.name,
                              description: avatar.description,
                              model_path: avatar.model_path,
                              background_url: avatar.background_url || '',
                              background_type: avatar.background_type,
                              welcome_text: avatar.welcome_text || '',
                              voice_provider: avatar.voice_provider,
                              voice_name: avatar.voice_name || '',
                              voice_description: avatar.voice_description || '',
                              atmosphere_config: avatar.atmosphere_config || {
                                background_sound: '',
                                lighting: 'normal',
                                mood: 'neutral'
                              }
                            });
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            if (confirm('Are you sure you want to delete this avatar?')) {
                              const { error } = await supabase
                                .from('live2d_avatars')
                                .delete()
                                .eq('avatar_id', avatar.avatar_id);
                              
                              if (error) throw error;
                              fetchAvatars();
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          avatar.voice_provider === 'openai' 
                            ? 'bg-emerald-100 text-emerald-700' 
                            : avatar.voice_provider === 'elevenlabs'
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-orange-100 text-orange-700'
                        }`}>
                          {avatar.voice_provider.toUpperCase()}
                        </span>
                        {avatar.voice_name && (
                          <span className="text-gray-600">• {avatar.voice_name}</span>
                        )}
                      </div>
                      {avatar.welcome_text && (
                        <p className="text-gray-600 italic text-xs">
                          "{avatar.welcome_text.substring(0, 60)}..."
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="create">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Model Preview */}
            {formData.model_path && (
              <Card>
                <CardHeader>
                  <CardTitle>Model Preview</CardTitle>
                  <CardDescription>Preview how the avatar will look</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="w-full bg-gray-100 rounded-lg" style={{ height: '200px' }}>
                    <AvatarPreview
                      modelPath={formData.model_path}
                      backgroundUrl={formData.background_url}
                      backgroundType={formData.background_type}
                      width={400}
                      height={200}
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Set up the avatar's basic details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="model_path">Live2D Model</Label>
                  
                  {/* Toggle between input methods */}
                  <div className="flex gap-2 mb-3">
                    <Button
                      type="button"
                      variant={modelInputMethod === 'path' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setModelInputMethod('path')}
                    >
                      Local Path
                    </Button>
                    <Button
                      type="button"
                      variant={modelInputMethod === 'url' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setModelInputMethod('url')}
                    >
                      URL
                    </Button>
                    <Button
                      type="button"
                      variant={modelInputMethod === 'file' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setModelInputMethod('file')}
                    >
                      Upload File
                    </Button>
                  </div>

                  {/* Path input method */}
                  {modelInputMethod === 'path' && (
                    <>
                      <Input
                        id="model_path"
                        value={formData.model_path}
                        onChange={(e) => setFormData({ ...formData, model_path: e.target.value })}
                        placeholder="https://cdn.jsdelivr.net/gh/guansss/pixi-live2d-display/test/assets/shizuku/shizuku.model.json"
                        required
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Enter the URL or path to the model.json file
                      </p>
                    </>
                  )}

                  {/* URL input method */}
                  {modelInputMethod === 'url' && (
                    <>
                      <Input
                        id="model_url"
                        value={formData.model_path}
                        onChange={(e) => setFormData({ ...formData, model_path: e.target.value })}
                        placeholder="https://example.com/live2d-models/model.json"
                        required
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Enter the full URL to the model.json file
                      </p>
                    </>
                  )}

                  {/* File upload method */}
                  {modelInputMethod === 'file' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Input
                          type="file"
                          accept=".json,.model3.json"
                          onChange={handleLocalFileSelect}
                          className="cursor-pointer"
                        />
                      </div>
                      <p className="text-xs text-gray-500">
                        Or upload Live2D model files to Supabase Storage:
                      </p>
                      <FileUploader
                        bucket="live2d-models"
                        folder="models"
                        onUploadComplete={(url) => setFormData({ ...formData, model_path: url })}
                        accept=".model3.json,.json"
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Character Details</CardTitle>
                <CardDescription>Define the character's personality and role</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="welcome_text">Welcome Message</Label>
                  <Textarea
                    id="welcome_text"
                    value={formData.welcome_text}
                    onChange={(e) => setFormData({ ...formData, welcome_text: e.target.value })}
                    placeholder="Welcome! I'm here to help you..."
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Voice Configuration</CardTitle>
                <CardDescription>Set up the avatar's voice</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="voice_provider">Voice Provider</Label>
                  <select
                    id="voice_provider"
                    value={formData.voice_provider}
                    onChange={(e) => setFormData({ ...formData, voice_provider: e.target.value as any })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2"
                  >
                    <option value="openai">OpenAI</option>
                    <option value="elevenlabs">ElevenLabs</option>
                    <option value="gemini">Gemini</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="voice_name">Voice Name</Label>
                  <Input
                    id="voice_name"
                    value={formData.voice_name}
                    onChange={(e) => setFormData({ ...formData, voice_name: e.target.value })}
                    placeholder="alloy, echo, shimmer..."
                  />
                </div>

                <div>
                  <Label htmlFor="voice_description">Voice Description</Label>
                  <Textarea
                    id="voice_description"
                    value={formData.voice_description}
                    onChange={(e) => setFormData({ ...formData, voice_description: e.target.value })}
                    placeholder="warm, friendly, childlike, matter-of-fact..."
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Background & Atmosphere</CardTitle>
                <CardDescription>Configure visual and audio atmosphere</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="background_type">Background Type</Label>
                  <select
                    id="background_type"
                    value={formData.background_type}
                    onChange={(e) => setFormData({ ...formData, background_type: e.target.value as any })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2"
                  >
                    <option value="static">Static Image</option>
                    <option value="video">Video</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="background_url">Background URL</Label>
                  <Input
                    id="background_url"
                    value={formData.background_url}
                    onChange={(e) => setFormData({ ...formData, background_url: e.target.value })}
                    placeholder="/backgrounds/forest.jpg or URL"
                  />
                  <p className="text-xs text-gray-500 mt-1 mb-2">
                    Upload background image or video:
                  </p>
                  <FileUploader
                    bucket="backgrounds"
                    onUploadComplete={(url) => setFormData({ ...formData, background_url: url })}
                    accept="image/*,video/*"
                  />
                </div>

                <div>
                  <Label htmlFor="atmosphere_sound">Background Sound</Label>
                  <Input
                    id="atmosphere_sound"
                    value={formData.atmosphere_config.background_sound}
                    onChange={(e) => setFormData({
                      ...formData,
                      atmosphere_config: {
                        ...formData.atmosphere_config,
                        background_sound: e.target.value
                      }
                    })}
                    placeholder="/sounds/forest.mp3"
                  />
                  <p className="text-xs text-gray-500 mt-1 mb-2">
                    Upload sound file:
                  </p>
                  <FileUploader
                    bucket="sounds"
                    onUploadComplete={(url) => setFormData({
                      ...formData,
                      atmosphere_config: {
                        ...formData.atmosphere_config,
                        background_sound: url
                      }
                    })}
                    accept="audio/*"
                  />
                </div>

                <div>
                  <Label htmlFor="atmosphere_lighting">Lighting</Label>
                  <select
                    id="atmosphere_lighting"
                    value={formData.atmosphere_config.lighting}
                    onChange={(e) => setFormData({
                      ...formData,
                      atmosphere_config: {
                        ...formData.atmosphere_config,
                        lighting: e.target.value
                      }
                    })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2"
                  >
                    <option value="bright">Bright</option>
                    <option value="normal">Normal</option>
                    <option value="dim">Dim</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="atmosphere_mood">Mood</Label>
                  <select
                    id="atmosphere_mood"
                    value={formData.atmosphere_config.mood}
                    onChange={(e) => setFormData({
                      ...formData,
                      atmosphere_config: {
                        ...formData.atmosphere_config,
                        mood: e.target.value
                      }
                    })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2"
                  >
                    <option value="neutral">Neutral</option>
                    <option value="happy">Happy</option>
                    <option value="calm">Calm</option>
                    <option value="energetic">Energetic</option>
                    <option value="serious">Serious</option>
                  </select>
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-4">
              <Button type="submit">
                <Save className="h-4 w-4 mr-2" />
                Create Avatar
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                Reset Form
              </Button>
            </div>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}

