import {PluginDataGrid, usePluginConnection, usePluginTranslation} from '@tabularis/plugin-api';
import type {GridData} from '../utils/data';

/** Read-only provider data rendered by the host's native grid. */
export function DataTable({data}: {data: GridData}) {
    const {connectionId} = usePluginConnection();
    const t = usePluginTranslation('supabase');
    return (
        <div className="sb-grid">
            <PluginDataGrid
                columns={data.columns}
                rows={data.rows}
                connectionId={connectionId}
                label={t('gridLabel')}
                fill
            />
        </div>
    );
}
