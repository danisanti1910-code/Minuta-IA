import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { UploadZone } from "@/components/upload-zone";
import { MeetingForm } from "@/components/meeting-form";
import { ExcelPreview } from "@/components/excel-preview";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Loader2, FileSpreadsheet, Plus } from "lucide-react";
import type { Project, MeetingMinutes, MeetingMinutesResponse } from "@shared/schema";

export interface FormData {
  meetingDate: Date;
  title: string;
  projectId: number | null;
  projectName: string;
  attendees: string[];
  summary: string;
  attachments: AttachmentData[];
}

export interface AttachmentData {
  id?: number;
  fileName: string;
  fileType: "file" | "link" | "image";
  fileUrl?: string;
  fileSize?: number;
  file?: File;
}

export default function Home() {
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [formData, setFormData] = useState<FormData | null>(null);
  const [originalTranscript, setOriginalTranscript] = useState<string>("");
  const [savedMinutes, setSavedMinutes] = useState<MeetingMinutes | null>(null);

  const { data: projects = [], isLoading: loadingProjects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const processTranscriptMutation = useMutation({
    mutationFn: async (data: { transcript: string; fileName?: string }) => {
      const res = await apiRequest("POST", "/api/process-transcript", data);
      return res.json() as Promise<MeetingMinutesResponse>;
    },
    onSuccess: (data) => {
      setFormData({
        meetingDate: new Date(data.meetingDate),
        title: data.title,
        projectId: null,
        projectName: data.projectSuggestion || "",
        attendees: data.attendees,
        summary: data.summary,
        attachments: [],
      });
      setIsProcessing(false);
      toast({
        title: "Transcripcion procesada",
        description: "La IA ha generado la minuta. Revisa y edita los campos si es necesario.",
      });
    },
    onError: (error) => {
      setIsProcessing(false);
      toast({
        title: "Error al procesar",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const saveMinutesMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await apiRequest("POST", "/api/meeting-minutes", {
        ...data,
        originalTranscript,
        meetingDate: data.meetingDate.toISOString(),
      });
      return res.json() as Promise<MeetingMinutes>;
    },
    onSuccess: (data) => {
      setSavedMinutes(data);
      toast({
        title: "Minuta guardada",
        description: "La minuta se ha guardado correctamente.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/meeting-minutes"] });
    },
    onError: (error) => {
      toast({
        title: "Error al guardar",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = async (content: string, fileName: string) => {
    setIsProcessing(true);
    setOriginalTranscript(content);
    processTranscriptMutation.mutate({ transcript: content, fileName });
  };

  const handleTextSubmit = async (text: string) => {
    setIsProcessing(true);
    setOriginalTranscript(text);
    processTranscriptMutation.mutate({ transcript: text });
  };

  const handleFormChange = (data: FormData) => {
    setFormData(data);
  };

  const handleSave = () => {
    if (formData) {
      saveMinutesMutation.mutate(formData);
    }
  };

  const handleDownloadExcel = async () => {
    if (!savedMinutes) {
      if (formData) {
        handleSave();
      }
      return;
    }

    try {
      const res = await fetch(`/api/meeting-minutes/${savedMinutes.id}/excel`);
      if (!res.ok) throw new Error("Failed to download");
      
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `minuta-${savedMinutes.title.replace(/\s+/g, "-")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Descarga completada",
        description: "El archivo Excel se ha descargado correctamente.",
      });
    } catch (error) {
      toast({
        title: "Error al descargar",
        description: "No se pudo descargar el archivo Excel.",
        variant: "destructive",
      });
    }
  };

  const handleNewMeeting = () => {
    setFormData(null);
    setSavedMinutes(null);
    setOriginalTranscript("");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header 
        onNewMeeting={handleNewMeeting}
        onDownloadExcel={handleDownloadExcel}
        canDownload={!!formData || !!savedMinutes}
        isSaving={saveMinutesMutation.isPending}
      />

      <main className="max-w-4xl mx-auto px-6 lg:px-8 py-8 lg:py-12">
        {!formData && !isProcessing && (
          <div className="space-y-8">
            <div className="text-center space-y-2">
              <h1 className="text-3xl font-semibold text-foreground">
                Generador de Minutas con IA
              </h1>
              <p className="text-muted-foreground">
                Sube una transcripcion o resumen de tu reunion y la IA lo convertira en una minuta estructurada
              </p>
            </div>
            <UploadZone 
              onFileUpload={handleFileUpload}
              onTextSubmit={handleTextSubmit}
            />
          </div>
        )}

        {isProcessing && (
          <div className="flex flex-col items-center justify-center py-16 space-y-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="text-center space-y-2">
              <p className="text-lg font-medium text-foreground">
                Procesando transcripcion...
              </p>
              <p className="text-sm text-muted-foreground">
                La IA esta analizando tu reunion y generando la minuta
              </p>
            </div>
          </div>
        )}

        {formData && !isProcessing && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold text-foreground">
                Editar Minuta
              </h2>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  onClick={handleNewMeeting}
                  data-testid="button-new-meeting"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Nueva Reunion
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={saveMinutesMutation.isPending}
                  data-testid="button-save-minutes"
                >
                  {saveMinutesMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : null}
                  Guardar Minuta
                </Button>
              </div>
            </div>

            <MeetingForm
              data={formData}
              projects={projects}
              onChange={handleFormChange}
              loadingProjects={loadingProjects}
            />

            <ExcelPreview data={formData} />

            <div className="sticky bottom-4 bg-background/95 backdrop-blur-sm p-4 border rounded-lg shadow-lg">
              <div className="flex flex-col sm:flex-row gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={handleSave}
                  disabled={saveMinutesMutation.isPending}
                  className="sm:w-auto w-full"
                  data-testid="button-save-draft"
                >
                  Guardar Borrador
                </Button>
                <Button
                  onClick={handleDownloadExcel}
                  disabled={saveMinutesMutation.isPending}
                  className="sm:w-auto w-full"
                  data-testid="button-download-excel"
                >
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  {savedMinutes ? "Descargar Excel" : "Guardar y Descargar Excel"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
