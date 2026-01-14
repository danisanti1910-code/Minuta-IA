import { Button } from "@/components/ui/button";
import { FileSpreadsheet, Plus, FileText, Loader2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { ProjectManager } from "@/components/project-manager";
import type { Project } from "@shared/schema";

interface HeaderProps {
  onNewMeeting: () => void;
  onDownloadExcel: () => void;
  canDownload: boolean;
  isSaving: boolean;
  selectedCount?: number;
  totalCount?: number;
  projects?: Project[];
  loadingProjects?: boolean;
}

export function Header({ 
  onNewMeeting, 
  onDownloadExcel, 
  canDownload, 
  isSaving, 
  selectedCount = 0, 
  totalCount = 0,
  projects = [],
  loadingProjects = false
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b">
      <div className="max-w-6xl mx-auto px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-md bg-primary text-primary-foreground">
              <FileText className="h-5 w-5" />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-lg font-semibold text-foreground leading-tight">
                Minutas AI
              </h1>
              <p className="text-xs text-muted-foreground">
                Generador inteligente
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            
            <ProjectManager projects={projects} isLoading={loadingProjects} />
            
            <Button
              variant="outline"
              size="sm"
              onClick={onNewMeeting}
              data-testid="button-header-new-meeting"
            >
              <Plus className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Nueva</span>
            </Button>
            
            {canDownload && (
              <Button
                size="sm"
                onClick={onDownloadExcel}
                disabled={isSaving}
                data-testid="button-header-download"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 sm:mr-2 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4 sm:mr-2" />
                )}
                <span className="hidden sm:inline">
                  Excel {selectedCount > 0 ? `(${selectedCount})` : totalCount > 0 ? `(${totalCount})` : ""}
                </span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
