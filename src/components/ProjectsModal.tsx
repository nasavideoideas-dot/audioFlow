import React from 'react';
import { X, Plus, Trash2, Copy, FolderOpen, Calendar, Clock, Disc } from 'lucide-react';
import { Project } from '../types';

interface ProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onNewProject,
  onDuplicateProject,
  onDeleteProject,
}) => {
  if (!isOpen) return null;

  return (
    <div
      id="modal-projects-manager"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none"
    >
      <div className="bg-[#0f1218] border border-[#232936] rounded-xl w-full max-w-xl max-h-[80vh] flex flex-col shadow-2xl text-xs">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1f2533] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen size={18} className="text-sky-400" />
            <h2 className="text-sm font-semibold tracking-wide text-white uppercase font-display">
              Projects Library (IndexedDB)
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onNewProject}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-sky-500 text-white font-medium hover:bg-sky-400 transition cursor-pointer"
            >
              <Plus size={13} />
              <span>New Project</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Project List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
          {projects.length === 0 ? (
            <div className="text-center py-12 text-neutral-500">
              No saved projects yet. Click New Project to create one.
            </div>
          ) : (
            projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              const dateStr = new Date(proj.updatedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={proj.id}
                  onClick={() => {
                    onSelectProject(proj.id);
                    onClose();
                  }}
                  className={`p-3.5 rounded-lg border flex items-center justify-between transition cursor-pointer ${
                    isActive
                      ? 'bg-sky-950/40 border-sky-500/70 text-white'
                      : 'bg-[#131620] border-[#222837] text-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-sm">{proj.name}</span>
                      {isActive && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-neutral-400 text-[11px]">
                      <span className="flex items-center gap-1">
                        <Disc size={12} className="text-indigo-400" />
                        {proj.audioFileName}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Calendar size={12} />
                        {dateStr}
                      </span>
                      <span>•</span>
                      <span className="capitalize text-neutral-300">{proj.sceneConfig.worldId}</span>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onDuplicateProject(proj.id)}
                      className="p-1.5 text-neutral-400 hover:text-white rounded hover:bg-[#1f2535] transition cursor-pointer"
                      title="Duplicate Project"
                    >
                      <Copy size={14} />
                    </button>
                    <button
                      onClick={() => onDeleteProject(proj.id)}
                      className="p-1.5 text-neutral-400 hover:text-rose-400 rounded hover:bg-[#1f2535] transition cursor-pointer"
                      title="Delete Project"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
