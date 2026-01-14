import { useState, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FolderOpen, Plus, Pencil, Trash2, Loader2, FileText, FolderPlus, List, AlertTriangle } from "lucide-react";
import type { Project, MeetingMinutes } from "@shared/schema";
import logoImage from "@assets/Logo_600_(4)_1768420343774.png";

interface ProjectSidebarProps {
  projects: Project[];
  minutes: MeetingMinutes[];
  selectedProjectId: number | null;
  onSelectProject: (projectId: number | null) => void;
  isLoading?: boolean;
}

export function ProjectSidebar({
  projects,
  minutes,
  selectedProjectId,
  onSelectProject,
  isLoading = false,
}: ProjectSidebarProps) {
  const { toast } = useToast();
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteProjectId, setDeleteProjectId] = useState<number | null>(null);
  const [reassignToProjectId, setReassignToProjectId] = useState<string>("none");

  const getMinutesCountByProject = (projectId: number | null) => {
    if (projectId === null) {
      return minutes.length;
    }
    return minutes.filter(m => m.projectId === projectId).length;
  };

  const minutesToReassign = useMemo(() => {
    if (!deleteProjectId) return [];
    return minutes.filter(m => m.projectId === deleteProjectId);
  }, [deleteProjectId, minutes]);

  const otherProjects = useMemo(() => {
    if (!deleteProjectId) return projects;
    return projects.filter(p => p.id !== deleteProjectId);
  }, [deleteProjectId, projects]);

  const createProjectMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/projects", { name });
      return res.json() as Promise<Project>;
    },
    onSuccess: () => {
      setNewProjectName("");
      toast({ title: "Proyecto creado", description: "El proyecto se ha creado correctamente." });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateProjectMutation = useMutation({
    mutationFn: async (project: Project) => {
      const res = await apiRequest("PUT", `/api/projects/${project.id}`, { name: project.name });
      return res.json() as Promise<Project>;
    },
    onSuccess: () => {
      setEditingProject(null);
      toast({ title: "Proyecto actualizado", description: "El nombre del proyecto se ha actualizado." });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const reassignMinutesMutation = useMutation({
    mutationFn: async ({ minuteIds, newProjectId }: { minuteIds: number[]; newProjectId: number | null }) => {
      const newProject = newProjectId ? projects.find(p => p.id === newProjectId) : null;
      await Promise.all(
        minuteIds.map(id => 
          apiRequest("PATCH", `/api/meeting-minutes/${id}/reassign`, {
            projectId: newProjectId,
            projectName: newProject?.name || null,
          })
        )
      );
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/projects/${id}`);
      return id;
    },
    onSuccess: (id) => {
      setDeleteProjectId(null);
      setReassignToProjectId("none");
      if (selectedProjectId === id) {
        onSelectProject(null);
      }
      toast({ title: "Proyecto eliminado", description: "El proyecto se ha eliminado y las minutas fueron reasignadas." });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/meeting-minutes"] });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleCreateProject = () => {
    if (newProjectName.trim()) {
      createProjectMutation.mutate(newProjectName.trim());
    }
  };

  const handleUpdateProject = () => {
    if (editingProject && editingProject.name.trim()) {
      updateProjectMutation.mutate(editingProject);
    }
  };

  const handleDeleteProject = async () => {
    if (!deleteProjectId) return;
    
    if (minutesToReassign.length > 0) {
      const newProjectId = reassignToProjectId === "none" ? null : parseInt(reassignToProjectId);
      await reassignMinutesMutation.mutateAsync({
        minuteIds: minutesToReassign.map(m => m.id),
        newProjectId,
      });
    }
    
    deleteProjectMutation.mutate(deleteProjectId);
  };

  return (
    <>
      <Sidebar>
        <SidebarHeader className="border-b border-sidebar-border p-4">
          <div className="flex flex-col gap-2">
            <img 
              src={logoImage} 
              alt="Community Lab Alliance" 
              className="h-8 w-auto brightness-0 invert"
            />
            <div className="flex items-center gap-2 text-xs opacity-80">
              <FileText className="h-4 w-4" />
              <span>Generador de Minutas</span>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="flex items-center justify-between">
              <span>Proyectos</span>
              <Dialog open={isManageOpen} onOpenChange={setIsManageOpen}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-6 w-6" data-testid="button-add-project-sidebar">
                    <FolderPlus className="h-4 w-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Administrar Proyectos</DialogTitle>
                    <DialogDescription>
                      Crea, edita o elimina proyectos para organizar tus minutas.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Nombre del nuevo proyecto"
                        value={newProjectName}
                        onChange={(e) => setNewProjectName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleCreateProject()}
                        data-testid="input-new-project-sidebar"
                      />
                      <Button 
                        onClick={handleCreateProject}
                        disabled={!newProjectName.trim() || createProjectMutation.isPending}
                        data-testid="button-create-project-sidebar"
                      >
                        {createProjectMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                      </Button>
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {projects.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          No hay proyectos. Crea uno nuevo.
                        </p>
                      ) : (
                        projects.map((project) => (
                          <div
                            key={project.id}
                            className="flex items-center justify-between p-2 rounded-md border bg-card"
                            data-testid={`manage-project-${project.id}`}
                          >
                            {editingProject?.id === project.id ? (
                              <Input
                                value={editingProject.name}
                                onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
                                onKeyDown={(e) => e.key === "Enter" && handleUpdateProject()}
                                className="flex-1 mr-2 h-8"
                                autoFocus
                              />
                            ) : (
                              <span className="text-sm">{project.name}</span>
                            )}
                            <div className="flex gap-1">
                              {editingProject?.id === project.id ? (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleUpdateProject}>
                                    {updateProjectMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <span className="text-xs">OK</span>}
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingProject(null)}>
                                    <span className="text-xs">X</span>
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingProject(project)}>
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteProjectId(project.id)}>
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={() => onSelectProject(null)}
                    isActive={selectedProjectId === null}
                    data-testid="sidebar-all-minutes"
                  >
                    <List className="h-4 w-4" />
                    <span>Todas las Minutas</span>
                    <Badge variant="secondary" className="ml-auto">
                      {getMinutesCountByProject(null)}
                    </Badge>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                {isLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  projects.map((project) => (
                    <SidebarMenuItem key={project.id}>
                      <SidebarMenuButton
                        onClick={() => onSelectProject(project.id)}
                        isActive={selectedProjectId === project.id}
                        data-testid={`sidebar-project-${project.id}`}
                      >
                        <FolderOpen className="h-4 w-4" />
                        <span className="truncate">{project.name}</span>
                        <Badge variant="secondary" className="ml-auto">
                          {getMinutesCountByProject(project.id)}
                        </Badge>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t p-4">
          <p className="text-xs text-muted-foreground text-center">
            Organiza tus minutas por proyecto
          </p>
        </SidebarFooter>
      </Sidebar>

      <AlertDialog open={!!deleteProjectId} onOpenChange={(open) => {
        if (!open) {
          setDeleteProjectId(null);
          setReassignToProjectId("none");
        }
      }}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              ¿Eliminar proyecto?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4">
                <p>Esta accion no se puede deshacer.</p>
                
                {minutesToReassign.length > 0 ? (
                  <div className="p-3 rounded-md bg-muted border space-y-3">
                    <p className="text-sm font-medium text-foreground">
                      Este proyecto tiene {minutesToReassign.length} minuta{minutesToReassign.length > 1 ? 's' : ''} asociada{minutesToReassign.length > 1 ? 's' : ''}.
                    </p>
                    <div className="space-y-2">
                      <Label htmlFor="reassign-select" className="text-sm">
                        Reasignar minutas a:
                      </Label>
                      <Select value={reassignToProjectId} onValueChange={setReassignToProjectId}>
                        <SelectTrigger id="reassign-select" data-testid="select-reassign-project">
                          <SelectValue placeholder="Seleccionar proyecto" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Sin proyecto (Sin asignar)</SelectItem>
                          {otherProjects.map((project) => (
                            <SelectItem key={project.id} value={project.id.toString()}>
                              {project.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm">Este proyecto no tiene minutas asociadas.</p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteProject}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteProjectMutation.isPending || reassignMinutesMutation.isPending}
            >
              {(deleteProjectMutation.isPending || reassignMinutesMutation.isPending) ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Eliminar Proyecto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
