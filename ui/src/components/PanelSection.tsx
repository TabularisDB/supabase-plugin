import type {ReactNode} from 'react';

export function PanelSection({
    title,
    hint,
    actions,
    children,
}: {
    title: string;
    hint?: string;
    actions?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="sb-section">
            <div className="sb-section-header">
                <div>
                    <h3>{title}</h3>
                    {hint && <p className="sb-hint">{hint}</p>}
                </div>
                {actions && <div className="sb-row">{actions}</div>}
            </div>
            {children}
        </section>
    );
}
