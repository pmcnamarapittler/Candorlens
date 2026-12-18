import { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { cn } from '../lib/cn';
import AuditList from './screens/AuditList';
import AuditSetup from './screens/AuditSetup';
import ReviewQueue from './screens/ReviewQueue';
import FlagReview from './screens/FlagReview';
import EvidenceView from './screens/EvidenceView';

export type Class5View =
  | { name: 'audits' }
  | { name: 'setup' }
  | { name: 'queue'; auditId: string }
  | { name: 'flag'; flagId: string; auditId: string }
  | { name: 'evidence'; flagId: string; auditId: string };

function viewKey(view: Class5View): string {
  switch (view.name) {
    case 'audits':
    case 'setup':
      return view.name;
    case 'queue':
      return `queue:${view.auditId}`;
    case 'flag':
    case 'evidence':
      return `${view.name}:${view.auditId}:${view.flagId}`;
  }
}

export interface Class5RootProps {
  initialView?: Class5View;
}

export default function Class5Root({ initialView = { name: 'audits' } }: Class5RootProps) {
  const [view, setView] = useState<Class5View>(initialView);
  const containerRef = useRef<HTMLDivElement>(null);
  const key = viewKey(view);

  // Move focus to the new view's heading on every navigation.
  useEffect(() => {
    containerRef.current?.querySelector<HTMLElement>('h1')?.focus();
  }, [key]);

  const renderView = () => {
    switch (view.name) {
      case 'audits':
        return (
          <AuditList
            onNewAudit={() => setView({ name: 'setup' })}
            onOpenAudit={(auditId) => setView({ name: 'queue', auditId })}
          />
        );
      case 'setup':
        return (
          <AuditSetup
            onCancel={() => setView({ name: 'audits' })}
            onCreated={(audit) => setView({ name: 'queue', auditId: audit.id })}
          />
        );
      case 'queue':
        return (
          <ReviewQueue
            auditId={view.auditId}
            onBack={() => setView({ name: 'audits' })}
            onOpenFlag={(flagId) => setView({ name: 'flag', flagId, auditId: view.auditId })}
          />
        );
      case 'flag':
        return (
          <FlagReview
            flagId={view.flagId}
            auditId={view.auditId}
            onBack={() => setView({ name: 'queue', auditId: view.auditId })}
            onOpenEvidence={(flagId) => setView({ name: 'evidence', flagId, auditId: view.auditId })}
            onNavigateFlag={(flagId) => setView({ name: 'flag', flagId, auditId: view.auditId })}
          />
        );
      case 'evidence':
        return (
          <EvidenceView
            flagId={view.flagId}
            onBack={() => setView({ name: 'flag', flagId: view.flagId, auditId: view.auditId })}
          />
        );
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <div
        role="note"
        className={cn(
          'flex items-center gap-2 px-6 sm:px-10 py-1.5 text-[12px]',
          'border-b border-[var(--color-brand-line)] bg-neutral-50 text-[var(--color-brand-muted)]',
        )}
      >
        <Info size={14} aria-hidden="true" />
        <span>Demo data. Fictional platforms.</span>
      </div>
      <div ref={containerRef} key={key} className="flex-1 px-6 sm:px-10 py-6 sm:py-7">
        {renderView()}
      </div>
    </div>
  );
}
