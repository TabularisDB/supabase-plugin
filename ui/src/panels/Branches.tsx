import {usePluginTranslation} from '@tabularis/plugin-api';
import {DataTable} from '../components/DataTable';
import {Feedback} from '../components/Feedback';
import {PanelSection} from '../components/PanelSection';
import {objectRows} from '../utils/data';
import {RefreshButton} from './RefreshButton';
import type {Optional, Project} from './types';
import {Unavailable} from './Unavailable';
import {useServiceData} from './useServiceData';

const columns = [
    'name',
    'status',
    'isDefault',
    'persistent',
    'gitBranch',
    'pullRequest',
    'updatedAt',
];

export function Branches({project}: {project: Project}) {
    const t = usePluginTranslation('supabase');
    const result = useServiceData<Optional<{branches: Record<string, unknown>[]}>>(
        project,
        'account_branches',
    );
    const data = result.data;
    return (
        <PanelSection
            title={t('branches.title')}
            hint={t('branches.hint')}
            actions={<RefreshButton pending={result.pending} onClick={() => void result.load()} />}
        >
            <Feedback pending={result.pending} error={result.error} />
            {data && !data.available && <Unavailable reason={data.reason} />}
            {data?.available &&
                (data.branches.length ? (
                    <DataTable
                        data={{
                            ...objectRows(data.branches, columns),
                            columns: columns.map((column) => t(`branches.columns.${column}`)),
                        }}
                    />
                ) : (
                    <p className="sb-hint">{t('branches.empty')}</p>
                ))}
        </PanelSection>
    );
}
