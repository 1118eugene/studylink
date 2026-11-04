import type { ReactNode } from 'react';

export type WorkspaceTab = {
  id: string;
  label: string;
  count?: ReactNode;
};

type WorkspaceTabsProps = {
  label: string;
  tabs: WorkspaceTab[];
  selected: string;
  onSelect: (id: string) => void;
};

export default function WorkspaceTabs({ label, tabs, selected, onSelect }: WorkspaceTabsProps) {
  return (
    <nav className="workspace-tabs" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-tab-${tab.id}`}
          type="button"
          aria-pressed={selected === tab.id}
          className="workspace-tab"
          onClick={() => onSelect(tab.id)}
        >
          <span>{tab.label}</span>
          {tab.count !== undefined ? <span className="workspace-tab-count">{tab.count}</span> : null}
        </button>
      ))}
    </nav>
  );
}
