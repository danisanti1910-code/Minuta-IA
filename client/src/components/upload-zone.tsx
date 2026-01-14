import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, FileText, FileType, Send, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface UploadZoneProps {
  onFileUpload: (content: string, fileName: string) => void;
  onTextSubmit: (text: string) => void;
}

export function UploadZone({ onFileUpload, onTextSubmit }: UploadZoneProps) {
  const { toast } = useToast();
  const [isDragging, setIsDragging] = useState(false);
  const [textContent, setTextContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      processFile(files[0]);
    }
  }, []);

  const processFile = async (file: File) => {
    const validTypes = ["text/plain", "application/pdf"];
    const validExtensions = [".txt", ".pdf"];
    
    const hasValidExtension = validExtensions.some(ext => 
      file.name.toLowerCase().endsWith(ext)
    );
    
    if (!validTypes.includes(file.type) && !hasValidExtension) {
      toast({
        title: "Formato no soportado",
        description: "Solo se permiten archivos TXT o PDF",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);

    if (file.type === "text/plain" || file.name.endsWith(".txt")) {
      const text = await file.text();
      onFileUpload(text, file.name);
    } else if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
      const formData = new FormData();
      formData.append("file", file);
      
      try {
        const res = await fetch("/api/parse-pdf", {
          method: "POST",
          body: formData,
        });
        
        if (!res.ok) throw new Error("Failed to parse PDF");
        
        const data = await res.json();
        onFileUpload(data.text, file.name);
      } catch (error) {
        console.error("Error parsing PDF:", error);
        toast({
          title: "Error al procesar PDF",
          description: "No se pudo leer el archivo PDF. Intenta copiando el texto directamente.",
          variant: "destructive",
        });
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleTextSubmit = () => {
    if (textContent.trim()) {
      onTextSubmit(textContent.trim());
    }
  };

  return (
    <Card className="border-2 border-dashed">
      <CardContent className="p-6">
        <Tabs defaultValue="upload" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="upload" data-testid="tab-upload-file">
              <Upload className="h-4 w-4 mr-2" />
              Subir Archivo
            </TabsTrigger>
            <TabsTrigger value="paste" data-testid="tab-paste-text">
              <FileText className="h-4 w-4 mr-2" />
              Pegar Texto
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="mt-0">
            <div
              className={`
                relative flex flex-col items-center justify-center
                min-h-48 rounded-lg border-2 border-dashed
                transition-colors cursor-pointer
                ${isDragging 
                  ? "border-primary bg-primary/5" 
                  : "border-muted-foreground/25 hover:border-primary/50"
                }
              `}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              data-testid="dropzone-upload"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.pdf,text/plain,application/pdf"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-file-upload"
              />
              
              <div className="flex flex-col items-center gap-4 p-6 text-center">
                <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted">
                  <Upload className="h-8 w-8 text-muted-foreground" />
                </div>
                
                <div className="space-y-2">
                  <p className="text-lg font-medium text-foreground">
                    Arrastra tu transcripcion aqui
                  </p>
                  <p className="text-sm text-muted-foreground">
                    O haz clic para seleccionar un archivo
                  </p>
                </div>

                <div className="flex gap-2 flex-wrap justify-center">
                  <Badge variant="secondary">
                    <FileType className="h-3 w-3 mr-1" />
                    TXT
                  </Badge>
                  <Badge variant="secondary">
                    <FileText className="h-3 w-3 mr-1" />
                    PDF
                  </Badge>
                </div>

                <Button variant="outline" size="sm" className="mt-2">
                  Buscar archivos
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="paste" className="mt-0">
            <div className="space-y-4">
              <Textarea
                placeholder="Pega aqui el resumen o transcripcion de tu reunion..."
                className="min-h-48 resize-none text-base"
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                data-testid="textarea-transcript"
              />
              
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">
                  {textContent.length} caracteres
                </p>
                <Button
                  onClick={handleTextSubmit}
                  disabled={!textContent.trim()}
                  data-testid="button-process-text"
                >
                  <Send className="h-4 w-4 mr-2" />
                  Procesar con IA
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
