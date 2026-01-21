import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { UploadZone } from "@/components/upload-zone";
import { MeetingForm } from "@/components/meeting-form";
import { ExcelPreview } from "@/components/excel-preview";
import { EditMinuteDialog } from "@/components/edit-minute-dialog";
import { Button } from "@/components/ui/button";
import { Loader2, FileSpreadsheet, Plus, Save, FolderDown } from "lucide-react";
import type {
  Project,
  MeetingMinutes,
  MeetingMinutesResponse,
} from "@shared/schema";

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

interface HomeProps {
  projects: Project[];
  loadingProjects: boolean;
  selectedProjectId: number | null;
}

export default function Home({
  projects,
  loadingProjects,
  selectedProjectId,
}: HomeProps) {
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [formData, setFormData] = useState<FormData | null>(null);
  const [originalTranscript, setOriginalTranscript] = useState<string>("");
  const [selectedMinuteIds, setSelectedMinuteIds] = useState<number[]>([]);
  const [editingMinute, setEditingMinute] = useState<MeetingMinutes | null>(
    null,
  );

  const { data: allMinutes = [], isLoading: loadingMinutes } = useQuery<
    MeetingMinutes[]
  >({
    queryKey: ["/api/meeting-minutes"],
  });

  const savedMinutes = useMemo(() => {
    if (selectedProjectId === null) {
      return allMinutes;
    }
    return allMinutes.filter((m) => m.projectId === selectedProjectId);
  }, [allMinutes, selectedProjectId]);

  const selectedProjectName = useMemo(() => {
    if (selectedProjectId === null) return null;
    const project = projects.find((p) => p.id === selectedProjectId);
    return project?.name || null;
  }, [projects, selectedProjectId]);

  useEffect(() => {
    setSelectedMinuteIds([]);
  }, [selectedProjectId]);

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
        description:
          "La IA ha generado la minuta. Revisa y edita los campos si es necesario.",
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
      const linkAttachments = (data.attachments || []).filter(
        (a) => a.fileType === "link",
      );
      const fileAttachments = (data.attachments || []).filter(
        (a) => a.fileType !== "link" && a.file instanceof File,
      );

      // Create meeting minutes first. Only send serializable attachments (links) in JSON.
      const res = await apiRequest("POST", "/api/meeting-minutes", {
        ...data,
        attachments: linkAttachments.map(({ file, ...rest }) => rest),
        originalTranscript,
        meetingDate: data.meetingDate.toISOString(),
      });
      const created = (await res.json()) as MeetingMinutes;

      // Upload staged files in a single request, linked to the created meetingMinutesId.
      if (fileAttachments.length > 0) {
        const formData = new FormData();
        fileAttachments.forEach((att) => {
          if (att.file) formData.append("files", att.file);
        });
        formData.append("meetingMinutesId", created.id.toString());

        const uploadRes = await fetch("/api/attachments/upload-multi", {
          method: "POST",
          body: formData,
          credentials: "include",
        });

        if (!uploadRes.ok) {
          const text = (await uploadRes.text()) || uploadRes.statusText;
          throw new Error(
            `Error al subir archivos: ${uploadRes.status}: ${text}`,
          );
        }
      }

      return created;
    },
    onSuccess: (data) => {
      setFormData(null);
      setOriginalTranscript("");
      setSelectedMinuteIds((prev) => [...prev, data.id]);
      toast({
        title: "Minuta guardada",
        description: "La minuta se ha agregado a la tabla.",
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

  const deleteMinuteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/meeting-minutes/${id}`);
      return id;
    },
    onSuccess: (id) => {
      setSelectedMinuteIds((prev) => prev.filter((i) => i !== id));
      toast({
        title: "Minuta eliminada",
        description: "La minuta se ha eliminado de la lista.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/meeting-minutes"] });
    },
    onError: (error) => {
      toast({
        title: "Error al eliminar",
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
    const idsToDownload =
      selectedMinuteIds.length > 0
        ? selectedMinuteIds
        : savedMinutes.map((m) => m.id);

    if (idsToDownload.length === 0) {
      toast({
        title: "Sin minutas",
        description:
          "Guarda al menos una minuta para poder descargar el Excel.",
        variant: "destructive",
      });
      return;
    }

    try {
      const res = await fetch("/api/meeting-minutes/export/excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: idsToDownload }),
      });

      if (!res.ok) throw new Error("Failed to download");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `minutas-${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Excel descargado",
        description: "El archivo Excel se ha descargado correctamente.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo descargar el archivo Excel.",
        variant: "destructive",
      });
    }
  };

  const handleDownloadFiles = async () => {
    const idsToDownload =
      selectedMinuteIds.length > 0
        ? selectedMinuteIds
        : savedMinutes.map((m) => m.id);

    if (idsToDownload.length === 0) {
      toast({
        title: "Sin minutas",
        description:
          "Guarda al menos una minuta para poder descargar archivos.",
        variant: "destructive",
      });
      return;
    }

    try {
      const res = await fetch("/api/attachments/download-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: idsToDownload }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to download");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `archivos-adjuntos-${new Date().toISOString().split("T")[0]}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Archivos descargados",
        description: "El archivo ZIP se ha descargado correctamente.",
      });
    } catch (error: any) {
      toast({
        title: "Sin archivos",
        description:
          error.message || "No hay archivos adjuntos para descargar.",
        variant: "destructive",
      });
    }
  };

  const handleNewMeeting = () => {
    setFormData(null);
    setOriginalTranscript("");
  };

  const handleDeleteMinute = (id: number) => {
    deleteMinuteMutation.mutate(id);
  };

  const handleEditMinute = (minute: MeetingMinutes) => {
    setEditingMinute(minute);
  };

  const canDownload = savedMinutes.length > 0;

  return (
    <div className="h-full bg-background">
      <div className="max-w-6xl mx-auto px-6 lg:px-8 py-8 lg:py-12">
        {!formData && !isProcessing && (
          <div className="space-y-8">
            <div className="text-center space-y-2">
              <h1 className="text-3xl font-semibold text-foreground">
                {selectedProjectName
                  ? `Proyecto: ${selectedProjectName}`
                  : "Generador de Minutas con IA"}
              </h1>
              <p className="text-muted-foreground">
                {selectedProjectName
                  ? `Minutas del proyecto ${selectedProjectName}`
                  : "Sube una transcripcion o resumen de tu reunion y la IA lo convertira en una minuta estructurada"}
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
                Nueva Minuta
              </h2>
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="outline"
                  onClick={handleNewMeeting}
                  data-testid="button-cancel-form"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={saveMinutesMutation.isPending}
                  data-testid="button-save-minutes"
                >
                  {saveMinutesMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Agregar a Tabla
                </Button>
              </div>
            </div>

            <MeetingForm
              data={formData}
              projects={projects}
              onChange={handleFormChange}
              loadingProjects={loadingProjects}
            />
          </div>
        )}

        <div className={formData && !isProcessing ? "mt-8" : ""}>
          <div className="space-y-4">
            {!formData && !isProcessing && savedMinutes.length > 0 && (
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-foreground">
                  Minutas Guardadas
                </h2>
                <Button
                  onClick={handleDownloadExcel}
                  disabled={savedMinutes.length === 0}
                  data-testid="button-download-excel"
                >
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Descargar Excel{" "}
                  {selectedMinuteIds.length > 0
                    ? `(${selectedMinuteIds.length})`
                    : `(${savedMinutes.length})`}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleDownloadFiles}
                  disabled={savedMinutes.length === 0}
                  data-testid="button-download-files"
                >
                  <FolderDown className="h-4 w-4 mr-2" />
                  Descargar archivos
                </Button>
              </div>
            )}

            {loadingMinutes ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ExcelPreview
                minutes={savedMinutes}
                selectedIds={selectedMinuteIds}
                onSelectionChange={setSelectedMinuteIds}
                onDelete={handleDeleteMinute}
                onEdit={handleEditMinute}
              />
            )}
          </div>
        </div>

        {savedMinutes.length > 0 && !formData && !isProcessing && (
          <div className="sticky bottom-4 mt-6 bg-background/95 backdrop-blur-sm p-4 border rounded-lg shadow-lg">
            <div className="flex flex-col sm:flex-row gap-3 justify-between items-center">
              <p className="text-sm text-muted-foreground">
                {selectedMinuteIds.length > 0
                  ? `${selectedMinuteIds.length} minutas seleccionadas para exportar`
                  : `${savedMinutes.length} minutas en total`}
              </p>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={handleNewMeeting}
                  className="sm:w-auto w-full"
                  data-testid="button-add-new"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Agregar Nueva
                </Button>
                <Button
                  onClick={handleDownloadExcel}
                  className="sm:w-auto w-full"
                  data-testid="button-download-excel-footer"
                >
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Descargar Excel
                </Button>
                <Button
                  variant="outline"
                  onClick={handleDownloadFiles}
                  className="sm:w-auto w-full"
                  data-testid="button-download-files-footer"
                >
                  <FolderDown className="h-4 w-4 mr-2" />
                  Descargar archivos
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <EditMinuteDialog
        minute={editingMinute}
        isOpen={!!editingMinute}
        onClose={() => setEditingMinute(null)}
        projects={projects}
      />
    </div>
  );
}
