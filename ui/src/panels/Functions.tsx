import {usePluginTranslation} from '@tabularis/plugin-api';
import {DataTable} from '../components/DataTable';
import {Feedback} from '../components/Feedback';
import {PanelSection} from '../components/PanelSection';
import {objectRows} from '../utils/data';
import {RefreshButton} from './RefreshButton';
import type {Optional, Project} from './types';
import {Unavailable} from './Unavailable';
import {useServiceData} from './useServiceData';

const columns = ['slug', 'name', 'status', 'version', 'verifyJwt', 'updatedAt'];

export function Functions({project}: {project: Project}) {
    const t = usePluginTranslation('supabase');
    const result = useServiceData<Optional<{functions: Record<string, unknown>[]}>>(
        project,
        'account_functions',
    );
    const data = result.data;
    return (
        <PanelSection
            title={t('functions.title')}
            hint={t('functions.hint')}
            actions={<RefreshButton pending={result.pending} onClick={() => void result.load()} />}
        >
            <Feedback pending={result.pending} error={result.error} />
            {data && !data.available && <Unavailable reason={data.reason} />}
            {data?.available &&
                (data.functions.length ? (
                    <DataTable
                        data={{
                            ...objectRows(data.functions, columns),
                            columns: columns.map((column) => t(`functions.columns.${column}`)),
                        }}
                    />
                ) : (
                    <p className="sb-hint">{t('functions.empty')}</p>
                ))}
        </PanelSection>
    );
}
