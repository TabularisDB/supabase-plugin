import {usePluginTranslation} from '@tabularis/plugin-api';
import {DataTable} from '../components/DataTable';
import {Feedback} from '../components/Feedback';
import {PanelSection} from '../components/PanelSection';
import {objectRows} from '../utils/data';
import {RefreshButton} from './RefreshButton';
import type {Optional, Project} from './types';
import {Unavailable} from './Unavailable';
import {useServiceData} from './useServiceData';

const columns = ['name', 'public', 'updatedAt'];

export function Storage({project}: {project: Project}) {
    const t = usePluginTranslation('supabase');
    const result = useServiceData<Optional<{buckets: Record<string, unknown>[]}>>(
        project,
        'account_buckets',
    );
    const data = result.data;
    return (
        <PanelSection
            title={t('storage.title')}
            hint={t('storage.hint')}
            actions={<RefreshButton pending={result.pending} onClick={() => void result.load()} />}
        >
            <Feedback pending={result.pending} error={result.error} />
            {data && !data.available && <Unavailable reason={data.reason} />}
            {data?.available &&
                (data.buckets.length ? (
                    <DataTable
                        data={{
                            ...objectRows(data.buckets, columns),
                            columns: columns.map((column) => t(`storage.columns.${column}`)),
                        }}
                    />
                ) : (
                    <p className="sb-hint">{t('storage.empty')}</p>
                ))}
        </PanelSection>
    );
}
